using RentBill.Data.Entities;

namespace RentBill.Data.Repositories;

public interface IOrderRepository
{
    Task<Order?> FindActivePendingByDeviceAsync(string deviceId, DateTime now, CancellationToken ct = default);
    Task<bool> CodeExistsAsync(string orderCode, CancellationToken ct = default);
    Task<Order?> GetByCodeAsync(string orderCode, CancellationToken ct = default);
    /// <summary>Kèm License; chỉ trả về nếu đúng thiết bị đã tạo đơn.</summary>
    Task<Order?> GetByCodeForDeviceAsync(string orderCode, string deviceId, CancellationToken ct = default);
    Task<bool> IsTransactionProcessedAsync(long sepayTransactionId, CancellationToken ct = default);
    void Add(Order order);
}
