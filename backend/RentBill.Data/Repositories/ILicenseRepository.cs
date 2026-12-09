using RentBill.Data.Entities;

namespace RentBill.Data.Repositories;

public interface ILicenseRepository
{
    Task<License?> GetByKeyWithActivationsAsync(string licenseKey, CancellationToken ct = default);
    void Add(License license);
    void AddActivation(LicenseActivation activation);
}
