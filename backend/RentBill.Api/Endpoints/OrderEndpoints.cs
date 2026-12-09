using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using RentBill.Api.Common;
using RentBill.Api.Data;
using RentBill.Api.Data.Entities;
using RentBill.Api.Models;
using RentBill.Api.Options;

namespace RentBill.Api.Endpoints;

public static class OrderEndpoints
{
    public const string CreatePolicy = "create-order";
    public const string StatusPolicy = "order-status";
    private const int MaxCodeRetries = 5;

    public static void MapOrderEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/orders");

        group.MapPost("/", async (
            CreateOrderRequest req, AppDbContext db, CodeGenerator codes, PaymentQrBuilder qr,
            IOptions<LicensingOptions> lic, IOptions<PayeeOptions> payee, TimeProvider clock) =>
        {
            if (!Validation.IsValidDeviceId(req.DeviceId))
                return Results.BadRequest(new ApiError("invalid_device", "DeviceId không hợp lệ"));

            var o = lic.Value;
            var now = clock.GetUtcNow().UtcDateTime;

            // Tái sử dụng đơn PENDING còn hạn của cùng thiết bị → tránh tạo đơn rác.
            var order = await db.Orders
                .Where(x => x.DeviceId == req.DeviceId && x.Status == OrderStatus.Pending && x.ExpiresAt > now)
                .OrderByDescending(x => x.CreatedAt)
                .FirstOrDefaultAsync();

            if (order is null)
            {
                for (var attempt = 0; ; attempt++)
                {
                    var code = codes.NewOrderCode();
                    if (!await db.Orders.AnyAsync(x => x.OrderCode == code)) { order = NewOrder(code); break; }
                    if (attempt >= MaxCodeRetries) return Results.Problem("Không sinh được mã đơn, vui lòng thử lại");
                }
                db.Orders.Add(order);
                await db.SaveChangesAsync();
            }

            var content = $"{o.TransferContentPrefix} {order.OrderCode}";
            var p = payee.Value;
            return Results.Ok(new CreateOrderResponse(order.OrderCode, order.ExpiresAt,
                new PaymentInfo(p.BankBin, p.BankName, p.AccountNumber, p.AccountName,
                    order.ExpectedAmount, content, qr.Build(order.ExpectedAmount, content))));

            Order NewOrder(string code) => new()
            {
                Id = Guid.NewGuid(),
                OrderCode = code,
                DeviceId = req.DeviceId,
                ExpectedAmount = o.ProPriceVnd,
                CreatedAt = now,
                ExpiresAt = now.AddMinutes(o.OrderExpiryMinutes),
            };
        }).RequireRateLimiting(CreatePolicy);

        // Chỉ trả licenseKey cho đúng thiết bị đã tạo đơn → người khác biết mã đơn cũng không lấy được key.
        group.MapGet("/{orderCode}/status", async (
            string orderCode, string deviceId, AppDbContext db, TimeProvider clock) =>
        {
            var order = await db.Orders.Include(x => x.License)
                .FirstOrDefaultAsync(x => x.OrderCode == orderCode.ToUpperInvariant() && x.DeviceId == deviceId);
            if (order is null) return Results.NotFound(new ApiError("order_not_found", "Không tìm thấy đơn hàng"));

            if (order.Status == OrderStatus.Pending && order.ExpiresAt <= clock.GetUtcNow().UtcDateTime)
            {
                order.Status = OrderStatus.Expired;
                await db.SaveChangesAsync();
            }

            return Results.Ok(new OrderStatusResponse(order.OrderCode, order.Status, order.License?.LicenseKey));
        }).RequireRateLimiting(StatusPolicy);
    }
}
