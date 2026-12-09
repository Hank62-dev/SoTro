using Microsoft.Extensions.Options;
using RentBill.Api.Models;
using RentBill.Api.Options;

namespace RentBill.Api.Endpoints;

public static class PlanEndpoints
{
    public static void MapPlanEndpoints(this IEndpointRouteBuilder app) =>
        app.MapGet("/api/plans/pro", (IOptions<LicensingOptions> o) =>
            Results.Ok(new PlanResponse(o.Value.ProPriceVnd, o.Value.MaxDevicesPerKey)));
}
