using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using RentBill.Business.Common;
using RentBill.Business.Options;
using RentBill.Business.Services;
using RentBill.Data;

namespace RentBill.Business;

public static class DependencyInjection
{
    /// <summary>Đăng ký lớp nghiệp vụ (kèm lớp dữ liệu bên dưới). Cấu hình thiếu/sai → app dừng ngay khi khởi động.</summary>
    public static IServiceCollection AddBusinessLayer(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddDataLayer(configuration);

        services.AddOptions<LicensingOptions>().Bind(configuration.GetSection(LicensingOptions.Section)).ValidateDataAnnotations().ValidateOnStart();
        services.AddOptions<PayeeOptions>().Bind(configuration.GetSection(PayeeOptions.Section)).ValidateDataAnnotations().ValidateOnStart();
        services.AddOptions<SyncOptions>().Bind(configuration.GetSection(SyncOptions.Section)).ValidateDataAnnotations().ValidateOnStart();
        services.AddOptions<SepayOptions>().Bind(configuration.GetSection(SepayOptions.Section))
            .Validate(o => !string.IsNullOrWhiteSpace(o.WebhookApiKey), "Sepay:WebhookApiKey is required")
            .ValidateOnStart();

        services.AddSingleton(TimeProvider.System);
        services.AddSingleton<CodeGenerator>();
        services.AddSingleton<PaymentQrBuilder>();

        services.AddScoped<IPlanService, PlanService>();
        services.AddScoped<IOrderService, OrderService>();
        services.AddScoped<ILicenseService, LicenseService>();
        services.AddScoped<ISepayWebhookService, SepayWebhookService>();
        services.AddScoped<ISyncService, SyncService>();
        return services;
    }
}
