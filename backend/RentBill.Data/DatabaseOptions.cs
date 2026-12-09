using System.ComponentModel.DataAnnotations;

namespace RentBill.Data;

public sealed class DatabaseOptions
{
    public const string Section = "Database";

    /// <summary>"Sqlite" hoặc "Postgres".</summary>
    [Required, RegularExpression("^(Sqlite|Postgres)$")] public string Provider { get; init; } = default!;
    [Required] public string ConnectionString { get; init; } = default!;
}
