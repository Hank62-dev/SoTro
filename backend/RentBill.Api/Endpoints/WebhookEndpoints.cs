using RentBill.Api.Common;
using RentBill.Business.Models;
using RentBill.Business.Services;

namespace RentBill.Api.Endpoints;

public static class WebhookEndpoints
{
    public static void MapWebhookEndpoints(this IEndpointRouteBuilder app) =>
        // SePay coi 200 + {success:true} là đã nhận → mọi nhánh bỏ qua vẫn trả OK để SePay không retry vô ích.
        app.MapPost("/api/webhooks/sepay", async (SepayWebhookPayload payload, ISepayWebhookService webhooks, CancellationToken ct) =>
            {
                var result = await webhooks.ProcessAsync(payload, ct);
                return Results.Ok(new { success = true, message = result.Message });
            })
            .AddEndpointFilter<SepayApiKeyFilter>();
}
