import type { House, Invoice, Room, SyncTable, Tombstone } from "@/types";

/** Dữ liệu được đồng bộ (trước khi mã hoá). Cấu hình thiết bị (Pro, nhà đang xem...) KHÔNG nằm ở đây. */
export interface SyncPayload {
  format: number;
  houses: House[];
  rooms: Room[];
  invoices: Invoice[];
  tombstones: Tombstone[];
}

type Versioned = { id: string; updatedAt: number };

/** JSON với khoá sắp xếp cố định — để so sánh nội dung không phụ thuộc thứ tự thuộc tính. */
export function stableStringify(value: unknown): string {
  return JSON.stringify(value, (_k, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : v,
  );
}

/** Bản sửa sau thắng. Cùng thời điểm → chọn theo nội dung để MỌI máy ra cùng một kết quả (không đẩy qua lại mãi). */
function pickNewer<T extends Versioned>(a: T, b: T): T {
  if (a.updatedAt !== b.updatedAt) return a.updatedAt > b.updatedAt ? a : b;
  return stableStringify(a) >= stableStringify(b) ? a : b;
}

function mergeById<T extends Versioned>(a: T[], b: T[]): Map<string, T> {
  const out = new Map(a.map((r) => [r.id, r]));
  for (const r of b) {
    const cur = out.get(r.id);
    out.set(r.id, cur ? pickNewer(cur, r) : r);
  }
  return out;
}

const byId = (x: { id: string }, y: { id: string }) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0);

/**
 * Gộp hai bản dữ liệu theo từng bản ghi. Kết quả không phụ thuộc thứ tự (merge(a,b) ≡ merge(b,a)).
 * Bản ghi bị xoá ở một máy sẽ bị xoá ở bản gộp, trừ khi máy khác sửa nó SAU thời điểm xoá.
 */
export function mergePayloads(a: SyncPayload, b: SyncPayload, format: number): SyncPayload {
  const tombs = new Map<string, Tombstone>(a.tombstones.map((t) => [t.id, t]));
  for (const t of b.tombstones) {
    const cur = tombs.get(t.id);
    if (!cur || t.deletedAt > cur.deletedAt) tombs.set(t.id, t);
  }
  const alive = <T extends Versioned>(table: SyncTable, records: Map<string, T>) =>
    [...records.values()]
      .filter((r) => {
        const t = tombs.get(`${table}:${r.id}`);
        return !t || r.updatedAt > t.deletedAt;
      })
      .sort(byId);

  return {
    format,
    houses: alive("houses", mergeById(a.houses, b.houses)),
    rooms: alive("rooms", mergeById(a.rooms, b.rooms)),
    invoices: alive("invoices", mergeById(a.invoices, b.invoices)),
    tombstones: [...tombs.values()].sort(byId),
  };
}

export function samePayload(a: SyncPayload, b: SyncPayload): boolean {
  return stableStringify(a) === stableStringify(b);
}
