using RentBill.Api.Common;
using RentBill.Business.Models;
using RentBill.Business.Services;

namespace RentBill.Api.Endpoints;

public static class LicenseEndpoints
{
    public const string ActivatePolicy = "activate-license";

    public static void MapLicenseEndpoints(this IEndpointRouteBuilder app) =>
        app.MapPost("/api/licenses/activate", async (ActivateLicenseRequest req, ILicenseService licenses, CancellationToken ct) =>
                (await licenses.ActivateAsync(req, ct)).ToHttp())
            .RequireRateLimiting(ActivatePolicy);
}
