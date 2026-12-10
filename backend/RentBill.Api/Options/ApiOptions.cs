using System.ComponentModel.DataAnnotations;

namespace RentBill.Api.Options;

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
    /// <summary>Mặc định đủ cho đồng bộ tự động (kéo + đẩy mỗi lần sửa dữ liệu).</summary>
    public RateLimitPolicyOptions Sync { get; init; } = new() { PermitLimit = 60, WindowSeconds = 60 };
}
