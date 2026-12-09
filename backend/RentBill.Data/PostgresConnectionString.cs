using Npgsql;

namespace RentBill.Data;

/// <summary>
/// Render/Neon/Supabase cấp chuỗi dạng URI "postgresql://user:pass@host:port/db?sslmode=require",
/// nhưng Npgsql chỉ nhận dạng "Host=...;Username=...". Hàm này chấp nhận cả hai.
/// </summary>
internal static class PostgresConnectionString
{
    public static string Normalize(string value)
    {
        if (!value.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) &&
            !value.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase))
            return value;

        var uri = new Uri(value);
        var userInfo = uri.UserInfo.Split(':', 2);
        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.IsDefaultPort || uri.Port <= 0 ? 5432 : uri.Port,
            Database = Uri.UnescapeDataString(uri.AbsolutePath.TrimStart('/')),
            Username = Uri.UnescapeDataString(userInfo[0]),
            Password = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : null,
        };

        // Giữ các tham số query (sslmode, ...) nếu có
        var query = uri.Query.TrimStart('?');
        foreach (var pair in query.Split('&', StringSplitOptions.RemoveEmptyEntries))
        {
            var kv = pair.Split('=', 2);
            var key = Uri.UnescapeDataString(kv[0]);
            if (kv.Length == 2) builder[key == "sslmode" ? "SSL Mode" : key] = Uri.UnescapeDataString(kv[1]);
        }
        return builder.ConnectionString;
    }
}
