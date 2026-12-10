using RentBill.Business.Common;

namespace RentBill.Api.Common;

public record ApiError(string Code, string Message);

/// <summary>Ánh xạ kết quả nghiệp vụ sang HTTP — chỉ lớp Api biết về status code.</summary>
public static class ResultExtensions
{
    public static IResult ToHttp<T>(this ServiceResult<T> result) =>
        result.IsSuccess
            ? Results.Ok(result.Value)
            : result.Error!.Kind switch
            {
                ErrorKind.Validation => Results.BadRequest(ToBody(result.Error)),
                ErrorKind.NotFound => Results.NotFound(ToBody(result.Error)),
                ErrorKind.Forbidden => Results.Json(ToBody(result.Error), statusCode: StatusCodes.Status403Forbidden),
                ErrorKind.Conflict => Results.Conflict(ToBody(result.Error)),
                _ => Results.Problem(result.Error.Message, statusCode: StatusCodes.Status500InternalServerError),
            };

    private static ApiError ToBody(ServiceError e) => new(e.Code, e.Message);
}
