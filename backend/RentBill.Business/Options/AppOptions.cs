using System.ComponentModel.DataAnnotations;

namespace RentBill.Business.Options;

/// <summary>Gói bản quyền & quy tắc sinh mã. Mọi giá trị đọc từ cấu hình, không hard-code.</summary>
public sealed class LicensingOptions
{
    public const string Section = "Licensing";

    [Range(1, long.MaxValue)] public decimal ProPriceVnd { get; init; }
    [Range(1, 100)] public int MaxDevicesPerKey { get; init; }
    [Required, RegularExpression("^[A-Z]{2,6}$")] public string OrderCodePrefix { get; init; } = default!;
    [Range(5, 10)] public int OrderCodeDigits { get; init; }
    [Required] public string TransferContentPrefix { get; init; } = default!;
    [Range(1, 1440)] public int OrderExpiryMinutes { get; init; }
    [Required, RegularExpression("^[A-Z]{2,6}$")] public string LicenseKeyPrefix { get; init; } = default!;
    [Range(2, 6)] public int LicenseKeyGroups { get; init; }
    [Range(3, 8)] public int LicenseKeyGroupLength { get; init; }
    [Required, MinLength(20)] public string LicenseKeyAlphabet { get; init; } = default!;
}

/// <summary>Tài khoản ngân hàng của dev nhận tiền bản quyền (đã liên kết SePay).</summary>
public sealed class PayeeOptions
{
    public const string Section = "Payee";

    [Required] public string BankBin { get; init; } = default!;
    [Required] public string BankName { get; init; } = default!;
    [Required] public string AccountNumber { get; init; } = default!;
    [Required] public string AccountName { get; init; } = default!;
    /// <summary>VD: https://img.vietqr.io/image</summary>
    [Required, Url] public string QrImageBaseUrl { get; init; } = default!;
    [Required] public string QrTemplate { get; init; } = default!;
    /// <summary>svg | png | jpg — img.vietqr.io hiện redirect png/jpg sang svg.</summary>
    [Required, RegularExpression("^(svg|png|jpg)$")] public string QrImageFormat { get; init; } = default!;
}

/// <summary>Đồng bộ đám mây (bản Pro). Có giá trị mặc định nên không bắt buộc khai báo.</summary>
public sealed class SyncOptions
{
    public const string Section = "Sync";

    /// <summary>Dung lượng tối đa một bản đồng bộ (đã mã hoá).</summary>
    [Range(1024, 50 * 1024 * 1024)] public int MaxPayloadBytes { get; init; } = 5 * 1024 * 1024;
}

public sealed class SepayOptions
{
    public const string Section = "Sepay";
    /// <summary>Đặt qua biến môi trường Sepay__WebhookApiKey, KHÔNG commit.</summary>
    public string WebhookApiKey { get; init; } = string.Empty;
}
