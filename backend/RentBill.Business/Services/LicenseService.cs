using RentBill.Business.Common;
using RentBill.Business.Models;
using RentBill.Data;
using RentBill.Data.Entities;
using RentBill.Data.Repositories;

namespace RentBill.Business.Services;

public interface ILicenseService
{
    Task<ServiceResult<ActivateLicenseResponse>> ActivateAsync(ActivateLicenseRequest request, CancellationToken ct = default);
}

internal sealed class LicenseService(ILicenseRepository licenses, IUnitOfWork uow) : ILicenseService
{
    public async Task<ServiceResult<ActivateLicenseResponse>> ActivateAsync(ActivateLicenseRequest request, CancellationToken ct = default)
    {
        if (!DeviceIdValidator.IsValid(request.DeviceId) || string.IsNullOrWhiteSpace(request.LicenseKey)
            || request.LicenseKey.Length > DataLimits.MaxCodeLength)
            return ServiceResult<ActivateLicenseResponse>.Fail(ErrorKind.Validation, "invalid_request", "Dữ liệu không hợp lệ");

        var license = await licenses.GetByKeyWithActivationsAsync(CodeGenerator.NormalizeKey(request.LicenseKey), ct);

        // Không phân biệt "sai key" và "key bị thu hồi" để tránh lộ thông tin cho kẻ dò mã.
        if (license is null || license.IsRevoked)
            return ServiceResult<ActivateLicenseResponse>.Fail(ErrorKind.NotFound, "invalid_key", "Mã kích hoạt không đúng");

        if (license.Activations.Any(a => a.DeviceId == request.DeviceId))
            return new ActivateLicenseResponse(true, license.Activations.Count, license.MaxDevices);

        if (license.Activations.Count >= license.MaxDevices)
            return ServiceResult<ActivateLicenseResponse>.Fail(ErrorKind.Conflict, "device_limit",
                $"Mã đã được dùng trên tối đa {license.MaxDevices} thiết bị");

        licenses.AddActivation(new LicenseActivation
        {
            Id = Guid.NewGuid(),
            LicenseId = license.Id,
            DeviceId = request.DeviceId,
        });
        await uow.SaveChangesAsync(ct);

        // EF đã fix-up navigation sau SaveChanges nên Activations đã gồm thiết bị mới.
        return new ActivateLicenseResponse(true, license.Activations.Count, license.MaxDevices);
    }
}
