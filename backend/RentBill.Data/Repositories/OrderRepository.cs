using Microsoft.EntityFrameworkCore;
using RentBill.Data.Entities;

namespace RentBill.Data.Repositories;

internal sealed class OrderRepository(AppDbContext db) : IOrderRepository
{
    public Task<Order?> FindActivePendingByDeviceAsync(string deviceId, DateTime now, CancellationToken ct = default) =>
        db.Orders
            .Where(o => o.DeviceId == deviceId && o.Status == OrderStatus.Pending && o.ExpiresAt > now)
            .OrderByDescending(o => o.CreatedAt)
            .FirstOrDefaultAsync(ct);

    public Task<bool> CodeExistsAsync(string orderCode, CancellationToken ct = default) =>
        db.Orders.AnyAsync(o => o.OrderCode == orderCode, ct);

    public Task<Order?> GetByCodeAsync(string orderCode, CancellationToken ct = default) =>
        db.Orders.FirstOrDefaultAsync(o => o.OrderCode == orderCode, ct);

    public Task<Order?> GetByCodeForDeviceAsync(string orderCode, string deviceId, CancellationToken ct = default) =>
        db.Orders.Include(o => o.License)
            .FirstOrDefaultAsync(o => o.OrderCode == orderCode && o.DeviceId == deviceId, ct);

    public Task<bool> IsTransactionProcessedAsync(long sepayTransactionId, CancellationToken ct = default) =>
        db.Orders.AnyAsync(o => o.SepayTransactionId == sepayTransactionId, ct);

    public void Add(Order order) => db.Orders.Add(order);
}
