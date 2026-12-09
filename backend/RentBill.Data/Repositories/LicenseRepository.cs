using Microsoft.EntityFrameworkCore;
using RentBill.Data.Entities;

namespace RentBill.Data.Repositories;

internal sealed class LicenseRepository(AppDbContext db) : ILicenseRepository
{
    public Task<License?> GetByKeyWithActivationsAsync(string licenseKey, CancellationToken ct = default) =>
        db.Licenses.Include(l => l.Activations).FirstOrDefaultAsync(l => l.LicenseKey == licenseKey, ct);

    public void Add(License license) => db.Licenses.Add(license);

    public void AddActivation(LicenseActivation activation) => db.LicenseActivations.Add(activation);
}
