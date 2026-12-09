using Microsoft.EntityFrameworkCore;
using RentBill.Api.Common;
using RentBill.Api.Data;
using RentBill.Api.Data.Entities;
using RentBill.Api.Models;

namespace RentBill.Api.Endpoints;

public static class LicenseEndpoints
{
    public const string ActivatePolicy = "activate-license";

    public static void MapLicenseEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/licenses/activate", async (ActivateLicenseRequest req, AppDbContext db) =>
        {
            if (!Validation.IsValidDeviceId(req.DeviceId) || string.IsNullOrWhiteSpace(req.LicenseKey)
                || req.LicenseKey.Length > Validation.MaxCodeLength)
                return Results.BadRequest(new ApiError("invalid_request", "Dữ liệu không hợp lệ"));

            var key = CodeGenerator.NormalizeKey(req.LicenseKey);
            var license = await db.Licenses.Include(l => l.Activations)
                .FirstOrDefaultAsync(l => l.LicenseKey == key);

            // Không phân biệt "sai key" và "key bị thu hồi" để tránh lộ thông tin cho kẻ dò mã.
            if (license is null || license.IsRevoked)
                return Results.NotFound(new ApiError("invalid_key", "Mã kích hoạt không đúng"));

            if (license.Activations.Any(a => a.DeviceId == req.DeviceId))
                return Results.Ok(new ActivateLicenseResponse(true, license.Activations.Count, license.MaxDevices));

            if (license.Activations.Count >= license.MaxDevices)
                return Results.Conflict(new ApiError("device_limit",
                    $"Mã đã được dùng trên tối đa {license.MaxDevices} thiết bị"));

            db.LicenseActivations.Add(new LicenseActivation
            {
                Id = Guid.NewGuid(),
                LicenseId = license.Id,
                DeviceId = req.DeviceId,
            });
            await db.SaveChangesAsync();

            // EF đã fix-up navigation sau SaveChanges nên Activations đã gồm thiết bị mới.
            return Results.Ok(new ActivateLicenseResponse(true, license.Activations.Count, license.MaxDevices));
        }).RequireRateLimiting(ActivatePolicy);
    }
}
