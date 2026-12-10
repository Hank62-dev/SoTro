using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.EntityFrameworkCore.Migrations.Operations;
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
        services.AddScoped<ISyncVaultRepository, SyncVaultRepository>();
        services.AddScoped<IUnitOfWork, UnitOfWork>();
        return services;
    }

    /// <summary>
    /// Tạo database, schema và các bảng CÒN THIẾU (MVP, chưa dùng EF Migrations).
    /// - Không dùng EnsureCreated: nó bỏ qua toàn bộ khi database đã có BẤT KỲ bảng nào
    ///   (Supabase luôn có sẵn bảng auth/storage) → bảng của app không bao giờ được tạo.
    /// - Bảng mới thêm ở phiên bản sau (VD: SyncVaults) được tạo bổ sung trên database đang chạy.
    /// Giới hạn: không thêm/sửa CỘT của bảng đã tồn tại — khi cần, chuyển sang EF Migrations.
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

        var existing = await GetExistingTablesAsync(db, options);
        var model = db.GetService<IDesignTimeModel>().Model;
        var operations = db.GetService<IMigrationsModelDiffer>()
            .GetDifferences(null, model.GetRelationalModel())
            .Where(op => op switch
            {
                EnsureSchemaOperation => true,
                CreateTableOperation t => !existing.Contains(t.Name),
                CreateIndexOperation i => !existing.Contains(i.Table),
                _ => false,
            })
            .ToList();

        var missing = operations.OfType<CreateTableOperation>().Select(t => t.Name).ToList();
        if (missing.Count == 0) return;

        var commands = db.GetService<IMigrationsSqlGenerator>().Generate(operations, model);
        await db.GetService<IMigrationCommandExecutor>().ExecuteNonQueryAsync(commands, db.GetService<IRelationalConnection>());
        logger.LogInformation("Created tables {Tables} (schema: {Schema})", string.Join(", ", missing), options.Schema ?? "default");
    }

    private static async Task<HashSet<string>> GetExistingTablesAsync(AppDbContext db, DatabaseOptions options)
    {
        var conn = db.Database.GetDbConnection();
        await db.Database.OpenConnectionAsync();
        try
        {
            await using var cmd = conn.CreateCommand();
            if (options.IsPostgres)
            {
                cmd.CommandText = "SELECT table_name FROM information_schema.tables WHERE table_schema = @schema";
                var p = cmd.CreateParameter();
                p.ParameterName = "schema";
                p.Value = string.IsNullOrEmpty(options.Schema) ? "public" : options.Schema;
                cmd.Parameters.Add(p);
            }
            else
            {
                cmd.CommandText = "SELECT name FROM sqlite_master WHERE type = 'table'";
            }

            var names = new HashSet<string>(StringComparer.Ordinal);
            await using var reader = await cmd.ExecuteReaderAsync();
            while (await reader.ReadAsync()) names.Add(reader.GetString(0));
            return names;
        }
        finally
        {
            await db.Database.CloseConnectionAsync();
        }
    }
}
