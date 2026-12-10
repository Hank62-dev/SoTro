using Microsoft.Extensions.Options;
using RentBill.Business.Common;
using RentBill.Business.Models;
using RentBill.Business.Options;
using RentBill.Data;
using RentBill.Data.Entities;
using RentBill.Data.Repositories;

namespace RentBill.Business.Services;

/// <summary>
/// Đồng bộ đám mây cho bản Pro. Dữ liệu đã được mã hoá đầu-cuối trên thiết bị:
/// server chỉ xác thực (mã Pro + thiết bị đã kích hoạt) rồi lưu/trả nguyên khối ciphertext.
/// </summary>
public interface ISyncService
{
    Task<ServiceResult<SyncPullResponse>> PullAsync(SyncPullRequest request, CancellationToken ct = default);
    Task<ServiceResult<SyncPushResponse>> PushAsync(SyncPushRequest request, CancellationToken ct = default);
}

internal sealed class SyncService(
    ILicenseRepository licenses,
    ISyncVaultRepository vaults,
    IUnitOfWork uow,
    IOptions<SyncOptions> options,
    TimeProvider clock) : ISyncService
{
    public async Task<ServiceResult<SyncPullResponse>> PullAsync(SyncPullRequest request, CancellationToken ct = default)
    {
        var auth = await AuthorizeAsync(request.LicenseKey, request.DeviceId, ct);
        if (auth.Error is not null) return ServiceResult<SyncPullResponse>.Fail(auth.Error.Kind, auth.Error.Code, auth.Error.Message);

        var vault = await vaults.GetAsync(auth.Value!.Id, ct);
        return vault is null
            ? new SyncPullResponse(0, null, null, null)
            : new SyncPullResponse(vault.Version, vault.KeyParams, vault.Ciphertext, vault.UpdatedAt);
    }

    public async Task<ServiceResult<SyncPushResponse>> PushAsync(SyncPushRequest request, CancellationToken ct = default)
    {
        if (request.BaseVersion < 0
            || string.IsNullOrWhiteSpace(request.KeyParams) || request.KeyParams.Length > DataLimits.MaxKeyParamsLength
            || request.Ciphertext is not { Length: > 0 })
            return Fail<SyncPushResponse>(ErrorKind.Validation, "invalid_request", "Dữ liệu không hợp lệ");

        if (request.Ciphertext.Length > options.Value.MaxPayloadBytes)
            return Fail<SyncPushResponse>(ErrorKind.Validation, "payload_too_large", "Dữ liệu đồng bộ vượt quá dung lượng cho phép");

        var auth = await AuthorizeAsync(request.LicenseKey, request.DeviceId, ct);
        if (auth.Error is not null) return Fail<SyncPushResponse>(auth.Error.Kind, auth.Error.Code, auth.Error.Message);

        var now = clock.GetUtcNow().UtcDateTime;
        var vault = await vaults.GetAsync(auth.Value!.Id, ct);

        // Client phải ghi đè đúng phiên bản nó đã đọc; lệch → kéo bản mới về, gộp rồi đẩy lại.
        if ((vault?.Version ?? 0) != request.BaseVersion) return Conflict();

        if (vault is null)
        {
            vault = new SyncVault { LicenseId = auth.Value.Id };
            vaults.Add(vault);
        }
        vault.KeyParams = request.KeyParams;
        vault.Ciphertext = request.Ciphertext;
        vault.Version = request.BaseVersion + 1;
        vault.UpdatedAt = now;

        try
        {
            await uow.SaveChangesAsync(ct);
        }
        catch (DataConflictException)
        {
            // Thiết bị khác vừa ghi cùng lúc (Version là concurrency token / trùng khoá chính).
            return Conflict();
        }

        return new SyncPushResponse(vault.Version, vault.UpdatedAt);
    }

    private async Task<ServiceResult<License>> AuthorizeAsync(string licenseKey, string deviceId, CancellationToken ct)
    {
        if (!DeviceIdValidator.IsValid(deviceId) || string.IsNullOrWhiteSpace(licenseKey) || licenseKey.Length > DataLimits.MaxCodeLength)
            return Fail<License>(ErrorKind.Validation, "invalid_request", "Dữ liệu không hợp lệ");

        var license = await licenses.GetByKeyWithActivationsAsync(CodeGenerator.NormalizeKey(licenseKey), ct);
        if (license is null || license.IsRevoked)
            return Fail<License>(ErrorKind.NotFound, "invalid_key", "Mã kích hoạt không đúng");

        if (license.Activations.All(a => a.DeviceId != deviceId))
            return Fail<License>(ErrorKind.Forbidden, "device_not_activated", "Thiết bị này chưa được kích hoạt với mã Pro");

        return license;
    }

    private static ServiceResult<SyncPushResponse> Conflict() =>
        Fail<SyncPushResponse>(ErrorKind.Conflict, "sync_conflict", "Dữ liệu trên mây vừa được thiết bị khác cập nhật");

    private static ServiceResult<T> Fail<T>(ErrorKind kind, string code, string message) => ServiceResult<T>.Fail(kind, code, message);
}
