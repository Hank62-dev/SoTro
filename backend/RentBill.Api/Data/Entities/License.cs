namespace RentBill.Api.Data.Entities;

public class License
{
    public Guid Id { get; set; }
    public string LicenseKey { get; set; } = default!;
    public int MaxDevices { get; set; }
    public bool IsRevoked { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public ICollection<LicenseActivation> Activations { get; set; } = new List<LicenseActivation>();
}

public class LicenseActivation
{
    public Guid Id { get; set; }
    public Guid LicenseId { get; set; }
    public string DeviceId { get; set; } = default!;
    public DateTime ActivatedAt { get; set; } = DateTime.UtcNow;
}
