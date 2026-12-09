using RentBill.Business.Services;

namespace RentBill.Api.Endpoints;

public static class PlanEndpoints
{
    public static void MapPlanEndpoints(this IEndpointRouteBuilder app) =>
        app.MapGet("/api/plans/pro", (IPlanService plans) => Results.Ok(plans.GetProPlan()));
}
