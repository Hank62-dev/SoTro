using Microsoft.EntityFrameworkCore;
using RentBill.Api.Data.Entities;

namespace RentBill.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<License> Licenses => Set<License>();
    public DbSet<LicenseActivation> LicenseActivations => Set<LicenseActivation>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Order>(e =>
        {
            e.HasIndex(o => o.OrderCode).IsUnique();
            // Idempotency: một giao dịch SePay chỉ được gán cho đúng một đơn.
            e.HasIndex(o => o.SepayTransactionId).IsUnique();
            e.HasIndex(o => o.DeviceId);
            e.Property(o => o.OrderCode).HasMaxLength(Validation.MaxCodeLength);
            e.Property(o => o.DeviceId).HasMaxLength(Validation.MaxDeviceIdLength);
            e.Property(o => o.Status).HasMaxLength(16);
            e.Property(o => o.ExpectedAmount).HasPrecision(18, 0);
            e.Property(o => o.PaidAmount).HasPrecision(18, 0);
        });

        b.Entity<License>(e =>
        {
            e.HasIndex(l => l.LicenseKey).IsUnique();
            e.Property(l => l.LicenseKey).HasMaxLength(Validation.MaxCodeLength);
            e.HasMany(l => l.Activations).WithOne().HasForeignKey(a => a.LicenseId);
        });

        b.Entity<LicenseActivation>(e =>
        {
            e.HasIndex(a => new { a.LicenseId, a.DeviceId }).IsUnique();
            e.Property(a => a.DeviceId).HasMaxLength(Validation.MaxDeviceIdLength);
        });
    }
}
