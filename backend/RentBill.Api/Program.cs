using System.Threading.RateLimiting;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.RateLimiting;
using RentBill.Api.Common;
using RentBill.Api.Endpoints;
using RentBill.Api.Options;
using RentBill.Business;
using RentBill.Data;

var builder = WebApplication.CreateBuilder(args);
var cfg = builder.Configuration;

// ---- Lớp nghiệp vụ + dữ liệu ----
builder.Services.AddBusinessLayer(cfg);

// ---- Lớp trình bày (HTTP) ----
var corsSettings = cfg.GetSection(CorsSettings.Section).Get<CorsSettings>() ?? new();
var rateSettings = cfg.GetSection(RateLimitSettings.Section).Get<RateLimitSettings>() ?? new();

builder.Services.AddScoped<SepayApiKeyFilter>();

builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
    .WithOrigins(corsSettings.AllowedOrigins)
    .WithMethods("GET", "POST")
    .WithHeaders("Content-Type")));

builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    // Chạy sau reverse proxy (Railway/Render/Nginx) để RemoteIpAddress là IP thật của client.
    o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    o.KnownNetworks.Clear();
    o.KnownProxies.Clear();
});

builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    AddIpPolicy(o, OrderEndpoints.CreatePolicy, rateSettings.CreateOrder);
    AddIpPolicy(o, OrderEndpoints.StatusPolicy, rateSettings.OrderStatus);
    AddIpPolicy(o, LicenseEndpoints.ActivatePolicy, rateSettings.ActivateLicense);
    AddIpPolicy(o, SyncEndpoints.Policy, rateSettings.Sync);
});

builder.Services.AddProblemDetails();
// Body JSON hỏng → 400 (không ném exception thành 500 ở môi trường Development).
builder.Services.Configure<RouteHandlerOptions>(o => o.ThrowOnBadRequest = false);

var app = builder.Build();

app.UseForwardedHeaders();
app.UseExceptionHandler();
app.UseCors();
app.UseRateLimiter();

await app.Services.InitializeDatabaseAsync();

app.MapGet("/health", () => Results.Ok(new { status = "ok" }));
app.MapPlanEndpoints();
app.MapOrderEndpoints();
app.MapWebhookEndpoints();
app.MapLicenseEndpoints();
app.MapSyncEndpoints();

app.Run();

static void AddIpPolicy(RateLimiterOptions o, string name, RateLimitPolicyOptions p) =>
    o.AddPolicy(name, ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = p.PermitLimit,
            Window = TimeSpan.FromSeconds(p.WindowSeconds),
            QueueLimit = 0,
        }));

public partial class Program;
