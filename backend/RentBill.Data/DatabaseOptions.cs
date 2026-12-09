using System.ComponentModel.DataAnnotations;

namespace RentBill.Data;

public sealed class DatabaseOptions
{
    public const string Section = "Database";

    /// <summary>"Sqlite" hoặc "Postgres".</summary>
    [Required, RegularExpression("^(Sqlite|Postgres)$")] public string Provider { get; init; } = default!;
    [Required] public string ConnectionString { get; init; } = default!;

    /// <summary>
    /// Schema riêng cho bảng của app (chỉ áp dụng Postgres). Trên Supabase KHÔNG dùng "public":
    /// mọi bảng trong public bị công khai qua Data API (anon key) nếu chưa bật RLS.
    /// </summary>
    [RegularExpression("^[a-z_][a-z0-9_]{0,62}$")] public string? Schema { get; init; }

    public bool IsPostgres => Provider == "Postgres";
}
