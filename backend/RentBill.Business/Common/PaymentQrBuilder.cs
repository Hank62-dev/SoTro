using Microsoft.Extensions.Options;
using RentBill.Business.Options;

namespace RentBill.Business.Common;

internal sealed class PaymentQrBuilder(IOptions<PayeeOptions> options)
{
    private readonly PayeeOptions _p = options.Value;

    public string Build(decimal amount, string addInfo) =>
        $"{_p.QrImageBaseUrl.TrimEnd('/')}/{_p.BankBin}-{_p.AccountNumber}-{_p.QrTemplate}.{_p.QrImageFormat}" +
        $"?amount={decimal.ToInt64(decimal.Round(amount))}" +
        $"&addInfo={Uri.EscapeDataString(addInfo)}" +
        $"&accountName={Uri.EscapeDataString(_p.AccountName)}";
}
