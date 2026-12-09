namespace RentBill.Api.Data.Entities;

public static class OrderStatus
{
    public const string Pending = "PENDING";
    public const string Paid = "PAID";
    public const string Expired = "EXPIRED";
}

public class Order
{
    public Guid Id { get; set; }
    public string OrderCode { get; set; } = default!;
    public string DeviceId { get; set; } = default!;
    public decimal ExpectedAmount { get; set; }
    public string Status { get; set; } = OrderStatus.Pending;
    public long? SepayTransactionId { get; set; }
    public decimal? PaidAmount { get; set; }
    public Guid? LicenseId { get; set; }
    public License? License { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime ExpiresAt { get; set; }
    public DateTime? PaidAt { get; set; }
}
