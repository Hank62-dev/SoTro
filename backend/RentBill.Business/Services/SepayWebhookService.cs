using System.Text.RegularExpressions;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using RentBill.Business.Common;
using RentBill.Business.Models;
using RentBill.Business.Options;
using RentBill.Data;
using RentBill.Data.Entities;
using RentBill.Data.Repositories;

namespace RentBill.Business.Services;

public interface ISepayWebhookService
{
    /// <summary>Đối soát giao dịch tiền vào với đơn hàng và cấp License. Idempotent theo mã giao dịch SePay.</summary>
    Task<WebhookResult> ProcessAsync(SepayWebhookPayload payload, CancellationToken ct = default);
}

internal sealed class SepayWebhookService(
    IOrderRepository orders,
    ILicenseRepository licenses,
    IUnitOfWork uow,
    CodeGenerator codes,
    IOptions<LicensingOptions> licensing,
    TimeProvider clock,
    ILogger<SepayWebhookService> logger) : ISepayWebhookService
{
    private const string TransferIn = "in";
    private readonly LicensingOptions _o = licensing.Value;

    public async Task<WebhookResult> ProcessAsync(SepayWebhookPayload payload, CancellationToken ct = default)
    {
        if (!string.Equals(payload.TransferType, TransferIn, StringComparison.OrdinalIgnoreCase))
            return new("Ignored outgoing transfer");

        if (await orders.IsTransactionProcessedAsync(payload.Id, ct))
            return new("Already processed");

        var orderCode = ExtractOrderCode(payload.Content);
        if (orderCode is null)
        {
            logger.LogInformation("SePay tx {Id}: no order code in content", payload.Id);
            return new("No matching order code");
        }

        var order = await orders.GetByCodeAsync(orderCode, ct);
        if (order is null || order.Status == OrderStatus.Paid)
            return new("Order not found or already paid");

        if (payload.TransferAmount < order.ExpectedAmount)
        {
            logger.LogWarning("Underpaid order {Code}: expected {Expected}, got {Actual}",
                orderCode, order.ExpectedAmount, payload.TransferAmount);
            return new("Insufficient amount");
        }

        // Đơn đã EXPIRED nhưng khách vẫn chuyển đủ tiền → vẫn cấp key (tiền đã nhận).
        try
        {
            await uow.ExecuteInTransactionAsync(async token =>
            {
                var license = new License
                {
                    Id = Guid.NewGuid(),
                    LicenseKey = codes.NewLicenseKey(),
                    MaxDevices = _o.MaxDevicesPerKey,
                };
                license.Activations.Add(new LicenseActivation
                {
                    Id = Guid.NewGuid(),
                    LicenseId = license.Id,
                    DeviceId = order.DeviceId,
                });
                licenses.Add(license);

                order.Status = OrderStatus.Paid;
                order.SepayTransactionId = payload.Id;
                order.PaidAmount = payload.TransferAmount;
                order.LicenseId = license.Id;
                order.PaidAt = clock.GetUtcNow().UtcDateTime;

                await uow.SaveChangesAsync(token);
            }, ct);
        }
        catch (DataConflictException ex)
        {
            // Unique index trên SepayTransactionId chặn webhook trùng chạy song song.
            logger.LogWarning(ex, "Concurrent/duplicate webhook for {Code}", orderCode);
            return new("Already processed");
        }

        logger.LogInformation("Issued license for order {Code}", orderCode);
        return new("License issued");
    }

    /// <summary>Ngân hàng có thể xoá khoảng trắng/đổi hoa thường trong nội dung CK, nên chỉ bắt PREFIX + N chữ số.</summary>
    private string? ExtractOrderCode(string? content)
    {
        var pattern = $@"{Regex.Escape(_o.OrderCodePrefix)}(\d{{{_o.OrderCodeDigits}}})(?!\d)";
        var match = Regex.Match(content ?? string.Empty, pattern, RegexOptions.IgnoreCase);
        return match.Success ? _o.OrderCodePrefix + match.Groups[1].Value : null;
    }
}
