using Microsoft.EntityFrameworkCore;
using RentBill.Data.Entities;

namespace RentBill.Data.Repositories;

internal sealed class SyncVaultRepository(AppDbContext db) : ISyncVaultRepository
{
    public Task<SyncVault?> GetAsync(Guid licenseId, CancellationToken ct = default) =>
        db.SyncVaults.FirstOrDefaultAsync(v => v.LicenseId == licenseId, ct);

    public void Add(SyncVault vault) => db.SyncVaults.Add(vault);
}
