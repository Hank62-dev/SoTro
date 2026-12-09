using System.Data.Common;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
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

    /// <summary>
    /// Tạo database/bảng nếu chưa có (MVP, chưa dùng EF Migrations).
    /// Không dùng EnsureCreated: nó bỏ qua việc tạo bảng khi database đã có BẤT KỲ bảng nào
    /// (VD: Supabase luôn có sẵn bảng trong schema auth/storage) → bảng của app không bao giờ được tạo.
    /// </summary>
    public static async Task InitializeDatabaseAsync(this IServiceProvider services)
    {
        await using var scope = services.CreateAsyncScope();
        var sp = scope.ServiceProvider;
        var db = sp.GetRequiredService<AppDbContext>();
        var options = sp.GetRequiredService<IOptions<DatabaseOptions>>().Value;
        var logger = sp.GetRequiredService<ILoggerFactory>().CreateLogger(typeof(DependencyInjection));
        var creator = db.GetService<IRelationalDatabaseCreator>();

        if (!await creator.ExistsAsync()) await creator.CreateAsync();
        if (await AppTablesExistAsync(db)) return;

        if (options.IsPostgres && !string.IsNullOrEmpty(options.Schema))
            // Tên schema đã được validate bằng regex ở DatabaseOptions nên an toàn khi ghép chuỗi.
#pragma warning disable EF1002
            await db.Database.ExecuteSqlRawAsync($"CREATE SCHEMA IF NOT EXISTS \"{options.Schema}\"");
#pragma warning restore EF1002

        await creator.CreateTablesAsync();
        logger.LogInformation("Created database tables (schema: {Schema})", options.Schema ?? "default");
    }

    private static async Task<bool> AppTablesExistAsync(AppDbContext db)
    {
        try
        {
            await db.Orders.AnyAsync();
            return true;
        }
        catch (DbException)
        {
            return false;
        }
    }
}
