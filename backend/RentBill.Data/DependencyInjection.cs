using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using RentBill.Data.Repositories;

namespace RentBill.Data;

public static class DependencyInjection
{
    public static IServiceCollection AddDataLayer(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<DatabaseOptions>()
            .Bind(configuration.GetSection(DatabaseOptions.Section))
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddDbContext<AppDbContext>((sp, o) =>
        {
            var db = sp.GetRequiredService<IOptions<DatabaseOptions>>().Value;
            _ = db.Provider switch
            {
                "Sqlite" => o.UseSqlite(db.ConnectionString),
                "Postgres" => o.UseNpgsql(PostgresConnectionString.Normalize(db.ConnectionString)),
                _ => throw new InvalidOperationException($"Unsupported Database:Provider '{db.Provider}'"),
            };
        });

        services.AddScoped<IOrderRepository, OrderRepository>();
        services.AddScoped<ILicenseRepository, LicenseRepository>();
        services.AddScoped<IUnitOfWork, UnitOfWork>();
        return services;
    }

    /// <summary>MVP: tự tạo schema. Khi schema bắt đầu thay đổi, chuyển sang EF Migrations.</summary>
    public static async Task InitializeDatabaseAsync(this IServiceProvider services)
    {
        await using var scope = services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.EnsureCreatedAsync();
    }
}
