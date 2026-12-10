namespace RentBill.Business.Models;

public record CreateOrderRequest(string DeviceId);

public record PaymentInfo(
    string BankBin, string BankName, string AccountNumber, string AccountName,
    decimal Amount, string TransferContent, string QrImageUrl);

public record CreateOrderResponse(string OrderCode, DateTime ExpiresAt, PaymentInfo Payment);

public record OrderStatusResponse(string OrderCode, string Status, string? LicenseKey);

public record ActivateLicenseRequest(string LicenseKey, string DeviceId);

public record ActivateLicenseResponse(bool Activated, int DevicesUsed, int MaxDevices);

public record PlanResponse(decimal ProPriceVnd, int MaxDevicesPerKey);

public record SyncPullRequest(string LicenseKey, string DeviceId);

/// <summary>Version = 0 nghĩa là chưa có bản đồng bộ nào. Ciphertext (byte[]) được serialize thành base64.</summary>
public record SyncPullResponse(long Version, string? KeyParams, byte[]? Ciphertext, DateTime? UpdatedAt);

public record SyncPushRequest(string LicenseKey, string DeviceId, long BaseVersion, string KeyParams, byte[] Ciphertext);

public record SyncPushResponse(long Version, DateTime UpdatedAt);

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

/// <summary>Kết quả xử lý webhook — luôn báo SePay đã nhận (200) kèm lý do.</summary>
public record WebhookResult(string Message);
