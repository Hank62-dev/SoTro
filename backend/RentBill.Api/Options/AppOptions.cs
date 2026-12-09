using System.ComponentModel.DataAnnotations;

namespace RentBill.Api.Options;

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

public sealed class SepayOptions
{
    public const string Section = "Sepay";
    /// <summary>Đặt qua biến môi trường Sepay__WebhookApiKey, KHÔNG commit.</summary>
    public string WebhookApiKey { get; init; } = string.Empty;
}

public sealed class CorsSettings
{
    public const string Section = "Cors";
    public string[] AllowedOrigins { get; init; } = [];
}

public sealed class RateLimitPolicyOptions
{
    [Range(1, 10_000)] public int PermitLimit { get; init; }
    [Range(1, 86_400)] public int WindowSeconds { get; init; }
}

public sealed class RateLimitSettings
{
    public const string Section = "RateLimiting";
    public RateLimitPolicyOptions CreateOrder { get; init; } = new();
    public RateLimitPolicyOptions ActivateLicense { get; init; } = new();
    public RateLimitPolicyOptions OrderStatus { get; init; } = new();
}

public sealed class DatabaseOptions
{
    public const string Section = "Database";
    /// <summary>"Sqlite" hoặc "Postgres".</summary>
    [Required] public string Provider { get; init; } = default!;
    [Required] public string ConnectionString { get; init; } = default!;
}
