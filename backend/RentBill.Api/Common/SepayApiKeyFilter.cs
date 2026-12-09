using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Options;
using RentBill.Business.Options;

namespace RentBill.Api.Common;

/// <summary>Xác thực header "Authorization: Apikey &lt;key&gt;" do SePay gửi, so sánh hằng-thời-gian.</summary>
public sealed class SepayApiKeyFilter(IOptions<SepayOptions> options, ILogger<SepayApiKeyFilter> logger) : IEndpointFilter
{
    private const string Scheme = "Apikey ";

    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext ctx, EndpointFilterDelegate next)
    {
        var expected = options.Value.WebhookApiKey;
        var header = ctx.HttpContext.Request.Headers.Authorization.ToString();

        if (string.IsNullOrEmpty(expected) || !header.StartsWith(Scheme, StringComparison.OrdinalIgnoreCase))
            return Results.Unauthorized();

        var incoming = header[Scheme.Length..].Trim();
        if (!CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(expected), Encoding.UTF8.GetBytes(incoming)))
        {
            logger.LogWarning("Invalid SePay webhook API key from {Ip}", ctx.HttpContext.Connection.RemoteIpAddress);
            return Results.Unauthorized();
        }

        return await next(ctx);
    }
}
