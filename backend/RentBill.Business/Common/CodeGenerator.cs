using System.Security.Cryptography;
using Microsoft.Extensions.Options;
using RentBill.Business.Options;

namespace RentBill.Business.Common;

/// <summary>Sinh mã đơn hàng & License Key bằng CSPRNG, định dạng lấy từ cấu hình.</summary>
internal sealed class CodeGenerator(IOptions<LicensingOptions> options)
{
    private readonly LicensingOptions _o = options.Value;

    public string NewOrderCode()
    {
        Span<char> digits = stackalloc char[_o.OrderCodeDigits];
        for (var i = 0; i < digits.Length; i++)
            digits[i] = (char)('0' + RandomNumberGenerator.GetInt32(10));
        return _o.OrderCodePrefix + new string(digits);
    }

    public string NewLicenseKey()
    {
        var groups = new string[_o.LicenseKeyGroups];
        for (var g = 0; g < groups.Length; g++)
            groups[g] = RandomNumberGenerator.GetString(_o.LicenseKeyAlphabet, _o.LicenseKeyGroupLength);
        return $"{_o.LicenseKeyPrefix}-{string.Join('-', groups)}";
    }

    public static string NormalizeKey(string raw) => raw.Trim().ToUpperInvariant();
}
