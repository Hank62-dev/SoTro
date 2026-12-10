namespace RentBill.Business.Common;

public enum ErrorKind
{
    Validation,
    NotFound,
    Forbidden,
    Conflict,
    Unexpected,
}

public sealed record ServiceError(ErrorKind Kind, string Code, string Message);

/// <summary>Kết quả nghiệp vụ: thành công kèm dữ liệu, hoặc lỗi có phân loại. Lớp Api tự ánh xạ sang HTTP status.</summary>
public sealed class ServiceResult<T>
{
    public T? Value { get; }
    public ServiceError? Error { get; }
    public bool IsSuccess => Error is null;

    private ServiceResult(T? value, ServiceError? error) => (Value, Error) = (value, error);

    public static ServiceResult<T> Ok(T value) => new(value, null);
    public static ServiceResult<T> Fail(ErrorKind kind, string code, string message) => new(default, new(kind, code, message));

    public static implicit operator ServiceResult<T>(T value) => Ok(value);
}
