using System.Text.RegularExpressions;

namespace RentBill.Api;

public static partial class Validation
{
    public const int MaxDeviceIdLength = 64;
    public const int MaxCodeLength = 48;

    // DeviceId do client sinh bằng crypto.randomUUID()
    [GeneratedRegex("^[A-Za-z0-9-]{16,64}$")]
    private static partial Regex DeviceIdRegex();

    public static bool IsValidDeviceId(string? id) => id is not null && DeviceIdRegex().IsMatch(id);
}
