using System.Text.RegularExpressions;
using RentBill.Data;

namespace RentBill.Business.Common;

internal static partial class DeviceIdValidator
{
    // DeviceId do client sinh bằng crypto.randomUUID()
    [GeneratedRegex("^[A-Za-z0-9-]{16,64}$")]
    private static partial Regex Pattern();

    public static bool IsValid(string? id) => id is { Length: <= DataLimits.MaxDeviceIdLength } && Pattern().IsMatch(id);
}
