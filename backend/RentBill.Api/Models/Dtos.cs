namespace RentBill.Api.Models;

public record CreateOrderRequest(string DeviceId);

public record PaymentInfo(
    string BankBin, string BankName, string AccountNumber, string AccountName,
    decimal Amount, string TransferContent, string QrImageUrl);

public record CreateOrderResponse(string OrderCode, DateTime ExpiresAt, PaymentInfo Payment);

public record OrderStatusResponse(string OrderCode, string Status, string? LicenseKey);

public record ActivateLicenseRequest(string LicenseKey, string DeviceId);

public record ActivateLicenseResponse(bool Activated, int DevicesUsed, int MaxDevices);

public record PlanResponse(decimal ProPriceVnd, int MaxDevicesPerKey);

public record ApiError(string Code, string Message);

/// <summary>Payload SePay gửi tới webhook (https://developer.sepay.vn/en/sepay-webhooks/tich-hop-webhook).</summary>
public record SepayWebhookPayload(
    long Id,
    string? Gateway,
    string? TransactionDate,
    string? AccountNumber,
    string? Code,
    string? Content,
    string? TransferType,
    decimal TransferAmount,
    decimal Accumulated,
    string? SubAccount,
    string? ReferenceCode,
    string? Description);
