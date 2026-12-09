using Microsoft.EntityFrameworkCore;

namespace RentBill.Data;

/// <summary>Ghi vi phạm ràng buộc (unique index...) — để lớp Business xử lý mà không phụ thuộc EF Core.</summary>
public sealed class DataConflictException(string message, Exception inner) : Exception(message, inner);

public interface IUnitOfWork
{
    /// <exception cref="DataConflictException">Khi vi phạm ràng buộc dữ liệu (VD: trùng unique index).</exception>
    Task SaveChangesAsync(CancellationToken ct = default);

    /// <summary>Chạy <paramref name="work"/> trong một transaction; lỗi → rollback.</summary>
    Task ExecuteInTransactionAsync(Func<CancellationToken, Task> work, CancellationToken ct = default);
}

internal sealed class UnitOfWork(AppDbContext db) : IUnitOfWork
{
    public async Task SaveChangesAsync(CancellationToken ct = default)
    {
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex)
        {
            throw new DataConflictException("Database constraint violated", ex);
        }
    }

    public async Task ExecuteInTransactionAsync(Func<CancellationToken, Task> work, CancellationToken ct = default)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        try
        {
            await work(ct);
            await tx.CommitAsync(ct);
        }
        catch
        {
            await tx.RollbackAsync(CancellationToken.None);
            db.ChangeTracker.Clear();
            throw;
        }
    }
}
