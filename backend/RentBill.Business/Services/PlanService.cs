using Microsoft.Extensions.Options;
using RentBill.Business.Models;
using RentBill.Business.Options;

namespace RentBill.Business.Services;

public interface IPlanService
{
    PlanResponse GetProPlan();
}

internal sealed class PlanService(IOptions<LicensingOptions> options) : IPlanService
{
    public PlanResponse GetProPlan() => new(options.Value.ProPriceVnd, options.Value.MaxDevicesPerKey);
}
