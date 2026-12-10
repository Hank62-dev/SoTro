import { INVOICE_STATUS } from "@/config/constants";
import { breakdownOf } from "@/lib/billing";
import type { Invoice } from "@/types";

export interface MonthStat {
  month: string;
  expected: number;
  collected: number;
  invoiceCount: number;
}

export interface RoomStat {
  roomId: string;
  roomCode: string;
  tenantName: string;
  collected: number;
  debt: number;
}

export interface YearReport {
  months: MonthStat[];
  rooms: RoomStat[];
  expected: number;
  collected: number;
  debt: number;
  elecUsage: number;
  waterUsage: number;
}

/** Tổng hợp doanh thu một năm từ các phiếu thu (đã lọc theo nhà + năm). */
export function buildYearReport(invoices: Invoice[], year: number): YearReport {
  const months: MonthStat[] = Array.from({ length: 12 }, (_, i) => ({
    month: `${year}-${String(i + 1).padStart(2, "0")}`,
    expected: 0,
    collected: 0,
    invoiceCount: 0,
  }));
  const rooms = new Map<string, RoomStat>();
  const latest = new Map<string, string>();
  let elecUsage = 0;
  let waterUsage = 0;

  for (const inv of invoices) {
    const m = months[Number(inv.billingMonth.slice(5, 7)) - 1];
    if (!m) continue;
    const paid = inv.status === INVOICE_STATUS.PAID;
    m.expected += inv.totalAmount;
    m.invoiceCount += 1;
    if (paid) m.collected += inv.totalAmount;

    // Tên khách/mã phòng lấy theo phiếu mới nhất
    const r = rooms.get(inv.roomId) ?? { roomId: inv.roomId, roomCode: inv.roomCode, tenantName: inv.tenantName, collected: 0, debt: 0 };
    if (inv.billingMonth >= (latest.get(inv.roomId) ?? "")) {
      latest.set(inv.roomId, inv.billingMonth);
      r.roomCode = inv.roomCode;
      r.tenantName = inv.tenantName;
    }
    if (paid) r.collected += inv.totalAmount;
    else r.debt += inv.totalAmount;
    rooms.set(inv.roomId, r);

    const b = breakdownOf(inv);
    elecUsage += b.elecUsage;
    waterUsage += b.waterUsage;
  }

  const expected = months.reduce((s, m) => s + m.expected, 0);
  const collected = months.reduce((s, m) => s + m.collected, 0);
  return {
    months,
    rooms: [...rooms.values()].sort((a, b) => a.roomCode.localeCompare(b.roomCode, "vi", { numeric: true })),
    expected,
    collected,
    debt: expected - collected,
    elecUsage,
    waterUsage,
  };
}
