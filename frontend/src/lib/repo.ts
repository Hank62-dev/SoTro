import { INVOICE_STATUS, SETTINGS_ID } from "@/config/constants";
import { calculateBill, type BillInput } from "@/lib/billing";
import { db } from "@/lib/db";
import type { Invoice, LandlordSettings, Room } from "@/types";

// ---------- Settings ----------
export type SettingsInput = Omit<LandlordSettings, "id" | "isPro" | "licenseKey">;

export async function saveSettings(input: SettingsInput) {
  await db.transaction("rw", db.settings, async () => {
    const current = await db.settings.get(SETTINGS_ID);
    await db.settings.put({ isPro: false, ...current, ...input, id: SETTINGS_ID });
  });
}

export async function activatePro(licenseKey: string) {
  const current = await db.settings.get(SETTINGS_ID);
  if (!current) throw new Error("Vui lòng hoàn tất Cài đặt trước khi nâng cấp");
  await db.settings.update(SETTINGS_ID, { isPro: true, licenseKey });
}

// ---------- Rooms ----------
export type RoomInput = Pick<
  Room,
  "roomCode" | "tenantName" | "tenantPhone" | "baseRent" | "serviceFee" | "lastElecIndex" | "lastWaterIndex"
>;

export async function addRoom(input: RoomInput): Promise<string> {
  const id = crypto.randomUUID();
  const last = await db.rooms.orderBy("sortOrder").last();
  await db.rooms.add({ ...input, id, sortOrder: (last?.sortOrder ?? 0) + 1, createdAt: Date.now() });
  return id;
}

export async function updateRoom(id: string, input: RoomInput) {
  await db.rooms.update(id, input);
}

/** Xoá phòng kèm toàn bộ lịch sử hoá đơn của phòng đó. */
export async function deleteRoom(id: string) {
  await db.transaction("rw", db.rooms, db.invoices, async () => {
    await db.invoices.where("roomId").equals(id).delete();
    await db.rooms.delete(id);
  });
}

// ---------- Invoices ----------
export type MeterInput = Pick<BillInput, "currElec" | "currWater" | "extraFee"> & { extraNote?: string };

/**
 * Tạo/cập nhật hoá đơn tháng `billingMonth` cho phòng.
 * - Hoá đơn mới: chỉ số cũ = chỉ số cuối của phòng; đơn giá lấy từ cài đặt hiện tại.
 * - Sửa hoá đơn: giữ nguyên chỉ số cũ & đơn giá đã chốt.
 * - Nếu là hoá đơn mới nhất của phòng → cập nhật chỉ số cuối của phòng.
 */
export async function upsertInvoice(room: Room, billingMonth: string, input: MeterInput): Promise<Invoice> {
  return db.transaction("rw", db.rooms, db.invoices, db.settings, async () => {
    const settings = await db.settings.get(SETTINGS_ID);
    if (!settings) throw new Error("Chưa cấu hình đơn giá. Vào Cài đặt trước.");

    const existing = await db.invoices.where({ roomId: room.id, billingMonth }).first();
    const base: BillInput = {
      prevElec: existing?.prevElec ?? room.lastElecIndex,
      prevWater: existing?.prevWater ?? room.lastWaterIndex,
      elecPrice: existing?.elecPrice ?? settings.defaultElecPrice,
      waterPrice: existing?.waterPrice ?? settings.defaultWaterPrice,
      baseRent: room.baseRent,
      serviceFee: room.serviceFee,
      currElec: input.currElec,
      currWater: input.currWater,
      extraFee: input.extraFee,
    };

    if (base.currElec < base.prevElec || base.currWater < base.prevWater)
      throw new Error("Chỉ số mới phải lớn hơn hoặc bằng chỉ số cũ");

    const invoice: Invoice = {
      ...base,
      id: existing?.id ?? crypto.randomUUID(),
      roomId: room.id,
      roomCode: room.roomCode,
      tenantName: room.tenantName,
      billingMonth,
      extraNote: input.extraNote?.trim() || undefined,
      totalAmount: calculateBill(base).total,
      status: existing?.status ?? INVOICE_STATUS.UNPAID,
      createdAt: existing?.createdAt ?? Date.now(),
      paidAt: existing?.paidAt,
    };
    await db.invoices.put(invoice);

    const newer = await db.invoices
      .where("roomId")
      .equals(room.id)
      .filter((i) => i.billingMonth > billingMonth)
      .count();
    if (newer === 0) await db.rooms.update(room.id, { lastElecIndex: input.currElec, lastWaterIndex: input.currWater });

    return invoice;
  });
}

export async function setInvoicePaid(id: string, paid: boolean) {
  await db.invoices.update(id, paid ? { status: INVOICE_STATUS.PAID, paidAt: Date.now() } : { status: INVOICE_STATUS.UNPAID, paidAt: undefined });
}

/** Xoá hoá đơn và trả chỉ số cuối của phòng về chỉ số cũ nếu đó là hoá đơn mới nhất. */
export async function deleteInvoice(invoice: Invoice) {
  await db.transaction("rw", db.rooms, db.invoices, async () => {
    await db.invoices.delete(invoice.id);
    const newer = await db.invoices
      .where("roomId")
      .equals(invoice.roomId)
      .filter((i) => i.billingMonth > invoice.billingMonth)
      .count();
    if (newer === 0)
      await db.rooms.update(invoice.roomId, { lastElecIndex: invoice.prevElec, lastWaterIndex: invoice.prevWater });
  });
}
