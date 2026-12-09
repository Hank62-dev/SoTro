using Microsoft.Extensions.Options;
using RentBill.Business.Common;
using RentBill.Business.Models;
using RentBill.Business.Options;
using RentBill.Data;
using RentBill.Data.Entities;
using RentBill.Data.Repositories;

namespace RentBill.Business.Services;

public interface IOrderService
{
    Task<ServiceResult<CreateOrderResponse>> CreateAsync(CreateOrderRequest request, CancellationToken ct = default);
    Task<ServiceResult<OrderStatusResponse>> GetStatusAsync(string orderCode, string deviceId, CancellationToken ct = default);
}

internal sealed class OrderService(
    IOrderRepository orders,
    IUnitOfWork uow,
    CodeGenerator codes,
    PaymentQrBuilder qr,
    IOptions<LicensingOptions> licensing,
    IOptions<PayeeOptions> payee,
    TimeProvider clock) : IOrderService
{
    private const int MaxCodeRetries = 5;

    public async Task<ServiceResult<CreateOrderResponse>> CreateAsync(CreateOrderRequest request, CancellationToken ct = default)
    {
        if (!DeviceIdValidator.IsValid(request.DeviceId))
            return ServiceResult<CreateOrderResponse>.Fail(ErrorKind.Validation, "invalid_device", "DeviceId không hợp lệ");

        var now = clock.GetUtcNow().UtcDateTime;

        // Tái sử dụng đơn PENDING còn hạn của cùng thiết bị → tránh tạo đơn rác.
        var order = await orders.FindActivePendingByDeviceAsync(request.DeviceId, now, ct);
        if (order is null)
        {
            var code = await NewUniqueCodeAsync(ct);
            if (code is null)
                return ServiceResult<CreateOrderResponse>.Fail(ErrorKind.Unexpected, "code_generation_failed", "Không sinh được mã đơn, vui lòng thử lại");

            order = new Order
            {
                Id = Guid.NewGuid(),
                OrderCode = code,
                DeviceId = request.DeviceId,
                ExpectedAmount = licensing.Value.ProPriceVnd,
                CreatedAt = now,
                ExpiresAt = now.AddMinutes(licensing.Value.OrderExpiryMinutes),
            };
            orders.Add(order);
            await uow.SaveChangesAsync(ct);
        }

        return ToResponse(order);
    }

    public async Task<ServiceResult<OrderStatusResponse>> GetStatusAsync(string orderCode, string deviceId, CancellationToken ct = default)
    {
        // Chỉ trả licenseKey cho đúng thiết bị đã tạo đơn → người khác biết mã đơn cũng không lấy được key.
        var order = await orders.GetByCodeForDeviceAsync(orderCode.ToUpperInvariant(), deviceId, ct);
        if (order is null)
            return ServiceResult<OrderStatusResponse>.Fail(ErrorKind.NotFound, "order_not_found", "Không tìm thấy đơn hàng");

        if (order.Status == OrderStatus.Pending && order.ExpiresAt <= clock.GetUtcNow().UtcDateTime)
        {
            order.Status = OrderStatus.Expired;
            await uow.SaveChangesAsync(ct);
        }

        return new OrderStatusResponse(order.OrderCode, order.Status, order.License?.LicenseKey);
    }

    private async Task<string?> NewUniqueCodeAsync(CancellationToken ct)
    {
        for (var attempt = 0; attempt <= MaxCodeRetries; attempt++)
        {
            var code = codes.NewOrderCode();
            if (!await orders.CodeExistsAsync(code, ct)) return code;
        }
        return null;
    }

    private CreateOrderResponse ToResponse(Order order)
    {
        var p = payee.Value;
        var content = $"{licensing.Value.TransferContentPrefix} {order.OrderCode}";
        return new CreateOrderResponse(order.OrderCode, order.ExpiresAt,
            new PaymentInfo(p.BankBin, p.BankName, p.AccountNumber, p.AccountName,
                order.ExpectedAmount, content, qr.Build(order.ExpectedAmount, content)));
    }
}
