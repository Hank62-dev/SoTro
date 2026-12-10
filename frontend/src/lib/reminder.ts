import { formatMoney, formatMonth } from "@/lib/format";
import { rentTransferNote } from "@/lib/vietqr";
import type { House, Invoice } from "@/types";

export interface DebtGroup {
  roomId: string;
  roomCode: string;
  tenantName: string;
  invoices: Invoice[];
  total: number;
}

/** Gom phiếu nợ theo phòng — mỗi khách nhận một tin nhắc gộp mọi tháng còn nợ. */
export function groupDebtsByRoom(invoices: Invoice[]): DebtGroup[] {
  const map = new Map<string, DebtGroup>();
  for (const inv of invoices) {
    const g = map.get(inv.roomId) ?? { roomId: inv.roomId, roomCode: inv.roomCode, tenantName: inv.tenantName, invoices: [], total: 0 };
    g.invoices.push(inv);
    g.total += inv.totalAmount;
    map.set(inv.roomId, g);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

/** Tin nhắn nhắc nợ lịch sự, kèm thông tin chuyển khoản — dán thẳng vào Zalo/Messenger. */
export function buildDebtMessage(house: Pick<House, "houseName" | "bankShortName" | "accountNumber" | "accountName">, g: DebtGroup): string {
  const lines = g.invoices.map((i) => `- Tháng ${formatMonth(i.billingMonth)}: ${formatMoney(i.totalAmount)}`);
  const notes = g.invoices.map((i) => rentTransferNote(i.roomCode, i.billingMonth)).join(", ");
  return [
    `Chào ${g.tenantName}, ${house.houseName} xin nhắc phòng ${g.roomCode} còn tiền phòng chưa thanh toán:`,
    ...lines,
    g.invoices.length > 1 ? `Tổng cộng: ${formatMoney(g.total)}` : null,
    "",
    `Chuyển khoản: ${house.bankShortName} - ${house.accountNumber} - ${house.accountName}`,
    `Nội dung: ${notes}`,
    "Nếu đã thanh toán, vui lòng bỏ qua tin này. Cảm ơn!",
  ]
    .filter((l) => l !== null)
    .join("\n");
}
