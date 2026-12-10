using RentBill.Api.Common;
using RentBill.Business.Models;
using RentBill.Business.Services;

namespace RentBill.Api.Endpoints;

/// <summary>Đồng bộ đám mây (Pro). Dùng POST để mã Pro nằm trong body, không lộ trên URL/log.</summary>
public static class SyncEndpoints
{
    public const string Policy = "sync";

    public static void MapSyncEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/sync").RequireRateLimiting(Policy);

        group.MapPost("/pull", async (SyncPullRequest req, ISyncService sync, CancellationToken ct) =>
            (await sync.PullAsync(req, ct)).ToHttp());

        group.MapPost("/push", async (SyncPushRequest req, ISyncService sync, CancellationToken ct) =>
            (await sync.PushAsync(req, ct)).ToHttp());
    }
}
