using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using RentBill.Data.Entities;

namespace RentBill.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options, IOptions<DatabaseOptions> database) : DbContext(options)
{
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<License> Licenses => Set<License>();
    public DbSet<LicenseActivation> LicenseActivations => Set<LicenseActivation>();
    public DbSet<SyncVault> SyncVaults => Set<SyncVault>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        var db = database.Value;
        if (db.IsPostgres && !string.IsNullOrEmpty(db.Schema)) b.HasDefaultSchema(db.Schema);

        b.Entity<Order>(e =>
        {
            e.HasIndex(o => o.OrderCode).IsUnique();
            // Idempotency: một giao dịch SePay chỉ được gán cho đúng một đơn.
            e.HasIndex(o => o.SepayTransactionId).IsUnique();
            e.HasIndex(o => o.DeviceId);
            e.Property(o => o.OrderCode).HasMaxLength(DataLimits.MaxCodeLength);
            e.Property(o => o.DeviceId).HasMaxLength(DataLimits.MaxDeviceIdLength);
            e.Property(o => o.Status).HasMaxLength(16);
            e.Property(o => o.ExpectedAmount).HasPrecision(18, 0);
            e.Property(o => o.PaidAmount).HasPrecision(18, 0);
        });

        b.Entity<License>(e =>
        {
            e.HasIndex(l => l.LicenseKey).IsUnique();
            e.Property(l => l.LicenseKey).HasMaxLength(DataLimits.MaxCodeLength);
            e.HasMany(l => l.Activations).WithOne().HasForeignKey(a => a.LicenseId);
        });

        b.Entity<LicenseActivation>(e =>
        {
            e.HasIndex(a => new { a.LicenseId, a.DeviceId }).IsUnique();
            e.Property(a => a.DeviceId).HasMaxLength(DataLimits.MaxDeviceIdLength);
        });

        b.Entity<SyncVault>(e =>
        {
            e.HasKey(v => v.LicenseId);
            e.HasOne<License>().WithOne().HasForeignKey<SyncVault>(v => v.LicenseId);
            e.Property(v => v.KeyParams).HasMaxLength(DataLimits.MaxKeyParamsLength);
            e.Property(v => v.Version).IsConcurrencyToken();
        });
    }
}

/// <summary>Giới hạn độ dài cột — dùng chung cho schema và validate ở Business.</summary>
public static class DataLimits
{
    public const int MaxDeviceIdLength = 64;
    public const int MaxCodeLength = 48;
    public const int MaxKeyParamsLength = 512;
}
