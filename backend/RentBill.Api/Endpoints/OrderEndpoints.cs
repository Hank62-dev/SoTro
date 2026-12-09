using RentBill.Api.Common;
using RentBill.Business.Models;
using RentBill.Business.Services;

namespace RentBill.Api.Endpoints;

public static class OrderEndpoints
{
    public const string CreatePolicy = "create-order";
    public const string StatusPolicy = "order-status";

    public static void MapOrderEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/orders");

        group.MapPost("/", async (CreateOrderRequest req, IOrderService orders, CancellationToken ct) =>
                (await orders.CreateAsync(req, ct)).ToHttp())
            .RequireRateLimiting(CreatePolicy);

        group.MapGet("/{orderCode}/status", async (string orderCode, string deviceId, IOrderService orders, CancellationToken ct) =>
                (await orders.GetStatusAsync(orderCode, deviceId, ct)).ToHttp())
            .RequireRateLimiting(StatusPolicy);
    }
}
