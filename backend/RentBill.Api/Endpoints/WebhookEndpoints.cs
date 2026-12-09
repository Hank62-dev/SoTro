using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using RentBill.Api.Common;
using RentBill.Api.Data;
using RentBill.Api.Data.Entities;
using RentBill.Api.Models;
using RentBill.Api.Options;

namespace RentBill.Api.Endpoints;

public static class WebhookEndpoints
{
    private const string TransferIn = "in";

    public static void MapWebhookEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/webhooks/sepay", async (
            SepayWebhookPayload payload, AppDbContext db, CodeGenerator codes,
            IOptions<LicensingOptions> lic, TimeProvider clock, ILogger<SepayWebhookPayload> logger) =>
        {
            // SePay coi 200 + {success:true} là đã nhận → các nhánh bỏ qua vẫn trả OK để SePay không retry vô ích.
            static IResult Ack(string message) => Results.Ok(new { success = true, message });

            if (!string.Equals(payload.TransferType, TransferIn, StringComparison.OrdinalIgnoreCase))
                return Ack("Ignored outgoing transfer");

            if (await db.Orders.AnyAsync(o => o.SepayTransactionId == payload.Id))
                return Ack("Already processed");

            var o = lic.Value;
            // Ngân hàng có thể xoá khoảng trắng/đổi hoa thường trong nội dung CK, nên chỉ bắt PREFIX + N chữ số.
            var pattern = $@"{Regex.Escape(o.OrderCodePrefix)}(\d{{{o.OrderCodeDigits}}})(?!\d)";
            var match = Regex.Match(payload.Content ?? string.Empty, pattern, RegexOptions.IgnoreCase);
            if (!match.Success)
            {
                logger.LogInformation("SePay tx {Id}: no order code in content", payload.Id);
                return Ack("No matching order code");
            }

            var orderCode = o.OrderCodePrefix + match.Groups[1].Value;
            var order = await db.Orders.FirstOrDefaultAsync(x => x.OrderCode == orderCode);
            if (order is null || order.Status == OrderStatus.Paid)
                return Ack("Order not found or already paid");

            if (payload.TransferAmount < order.ExpectedAmount)
            {
                logger.LogWarning("Underpaid order {Code}: expected {Expected}, got {Actual}",
                    orderCode, order.ExpectedAmount, payload.TransferAmount);
                return Ack("Insufficient amount");
            }

            // Đơn đã EXPIRED nhưng khách vẫn chuyển đủ tiền → vẫn cấp key (tiền đã nhận).
            await using var tx = await db.Database.BeginTransactionAsync();
            try
            {
                var license = new License
                {
                    Id = Guid.NewGuid(),
                    LicenseKey = codes.NewLicenseKey(),
                    MaxDevices = o.MaxDevicesPerKey,
                };
                license.Activations.Add(new LicenseActivation
                {
                    Id = Guid.NewGuid(),
                    LicenseId = license.Id,
                    DeviceId = order.DeviceId,
                });
                db.Licenses.Add(license);

                order.Status = OrderStatus.Paid;
                order.SepayTransactionId = payload.Id;
                order.PaidAmount = payload.TransferAmount;
                order.LicenseId = license.Id;
                order.PaidAt = clock.GetUtcNow().UtcDateTime;

                await db.SaveChangesAsync();
                await tx.CommitAsync();

                logger.LogInformation("Issued license for order {Code}", orderCode);
                return Results.Ok(new { success = true });
            }
            catch (DbUpdateException ex)
            {
                // Unique index trên SepayTransactionId chặn webhook trùng chạy song song.
                await tx.RollbackAsync();
                logger.LogWarning(ex, "Concurrent/duplicate webhook for {Code}", orderCode);
                return Ack("Already processed");
            }
        }).AddEndpointFilter<SepayApiKeyFilter>();
    }
}
