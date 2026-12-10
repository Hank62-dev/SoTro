namespace RentBill.Data.Entities;

/// <summary>
/// Bản dữ liệu đồng bộ của một mã Pro — đã mã hoá đầu-cuối trên thiết bị.
/// Server chỉ lưu và trả lại nguyên khối, KHÔNG có khoá để giải mã.
/// </summary>
public class SyncVault
{
    public Guid LicenseId { get; set; }

    /// <summary>Tham số sinh khoá (thuật toán KDF, salt, số vòng) — client tự định nghĩa, server coi là chuỗi mờ.</summary>
    public string KeyParams { get; set; } = default!;

    public byte[] Ciphertext { get; set; } = default!;

    /// <summary>Tăng mỗi lần ghi; client gửi kèm phiên bản đã đọc để chống ghi đè lẫn nhau (optimistic concurrency).</summary>
    public long Version { get; set; }

    public DateTime UpdatedAt { get; set; }
}
