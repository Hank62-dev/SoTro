using RentBill.Data.Entities;

namespace RentBill.Data.Repositories;

public interface ISyncVaultRepository
{
    Task<SyncVault?> GetAsync(Guid licenseId, CancellationToken ct = default);
    void Add(SyncVault vault);
}
