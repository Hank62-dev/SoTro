using Microsoft.AspNetCore.RateLimiting;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using RentBill.Api.Common;
using RentBill.Api.Data;
using RentBill.Api.Endpoints;
using RentBill.Api.Options;

var builder = WebApplication.CreateBuilder(args);
var cfg = builder.Configuration;

// ---- Options (validate khi khởi động: thiếu cấu hình → fail sớm) ----
builder.Services.AddOptions<LicensingOptions>().Bind(cfg.GetSection(LicensingOptions.Section)).ValidateDataAnnotations().ValidateOnStart();
builder.Services.AddOptions<PayeeOptions>().Bind(cfg.GetSection(PayeeOptions.Section)).ValidateDataAnnotations().ValidateOnStart();
builder.Services.AddOptions<DatabaseOptions>().Bind(cfg.GetSection(DatabaseOptions.Section)).ValidateDataAnnotations().ValidateOnStart();
builder.Services.AddOptions<SepayOptions>().Bind(cfg.GetSection(SepayOptions.Section))
    .Validate(o => !string.IsNullOrWhiteSpace(o.WebhookApiKey), "Sepay:WebhookApiKey is required").ValidateOnStart();

var corsSettings = cfg.GetSection(CorsSettings.Section).Get<CorsSettings>() ?? new();
var rateSettings = cfg.GetSection(RateLimitSettings.Section).Get<RateLimitSettings>() ?? new();
var dbOptions = cfg.GetSection(DatabaseOptions.Section).Get<DatabaseOptions>()
    ?? throw new InvalidOperationException("Missing Database configuration");

// ---- Services ----
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddSingleton<CodeGenerator>();
builder.Services.AddSingleton<PaymentQrBuilder>();
builder.Services.AddScoped<SepayApiKeyFilter>();

builder.Services.AddDbContext<AppDbContext>(o => _ = dbOptions.Provider switch
{
    "Sqlite" => o.UseSqlite(dbOptions.ConnectionString),
    "Postgres" => o.UseNpgsql(dbOptions.ConnectionString),
    _ => throw new InvalidOperationException($"Unsupported Database:Provider '{dbOptions.Provider}'"),
});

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
});

builder.Services.AddProblemDetails();
// Body JSON hỏng → 400 (không ném exception thành 500 ở môi trường Development).
builder.Services.Configure<RouteHandlerOptions>(o => o.ThrowOnBadRequest = false);

var app = builder.Build();

app.UseForwardedHeaders();
app.UseExceptionHandler();
app.UseCors();
app.UseRateLimiter();

// MVP: tự tạo schema. Khi schema bắt đầu thay đổi, chuyển sang EF Migrations (dotnet ef migrations add ...).
using (var scope = app.Services.CreateScope())
    await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.EnsureCreatedAsync();

app.MapGet("/health", () => Results.Ok(new { status = "ok" }));
app.MapPlanEndpoints();
app.MapOrderEndpoints();
app.MapWebhookEndpoints();
app.MapLicenseEndpoints();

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
