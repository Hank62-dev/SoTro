import { INVOICE_STATUS, LEGACY_PENDING_LICENSE_STORAGE_KEY, SETTINGS_ID } from "@/config/constants";
import { calculateBill, sumExtras, type BillInput } from "@/lib/billing";
import { db } from "@/lib/db";
import { notifyLocalChange } from "@/lib/sync/events";
import type { DeviceSettings, ExtraItem, House, Invoice, Room, SyncTable } from "@/types";

/**
 * Mọi thao tác ghi dữ liệu nghiệp vụ đi qua đây để:
 * - đóng dấu `updatedAt` (gộp dữ liệu giữa các máy theo "bản sửa sau thắng"),
 * - ghi dấu xoá (tombstone) để bản ghi đã xoá không "sống lại" khi đồng bộ,
 * - báo cho bộ đồng bộ biết có thay đổi.
 */

function tombstones(table: SyncTable, ids: string[]) {
  const deletedAt = Date.now();
  return db.tombstones.bulkPut(ids.map((recordId) => ({ id: `${table}:${recordId}`, table, recordId, deletedAt })));
}

// ---------- Cấu hình thiết bị (không đồng bộ) ----------
export async function getDeviceSettings(): Promise<DeviceSettings> {
  return (await db.settings.get(SETTINGS_ID)) ?? { id: SETTINGS_ID, isPro: false };
}

export async function patchDeviceSettings(patch: Partial<Omit<DeviceSettings, "id">>) {
  await db.transaction("rw", db.settings, async () => {
    await db.settings.put({ ...(await getDeviceSettings()), ...patch, id: SETTINGS_ID });
  });
}

/** Bật Pro trên máy này (sau khi server đã xác nhận mã). Không cần đã cài đặt nhà trọ. */
export async function activatePro(licenseKey: string) {
  await patchDeviceSettings({ isPro: true, licenseKey });
  notifyLocalChange(); // máy đã bật đồng bộ từ trước thì đồng bộ luôn
}

/** Bản trước lưu tạm mã Pro trong localStorage khi máy chưa cài đặt → chuyển vào cấu hình thiết bị. */
export async function migrateLegacyPendingLicense() {
  const key = localStorage.getItem(LEGACY_PENDING_LICENSE_STORAGE_KEY);
  if (!key) return;
  if (!(await getDeviceSettings()).isPro) await activatePro(key);
  localStorage.removeItem(LEGACY_PENDING_LICENSE_STORAGE_KEY);
}

export async function setActiveHouse(houseId: string) {
  await patchDeviceSettings({ activeHouseId: houseId });
}

// ---------- Nhà trọ ----------
export type HouseInput = Omit<House, "id" | "sortOrder" | "createdAt" | "updatedAt">;

/** Tạo nhà mới và chuyển sang xem nhà đó. */
export async function addHouse(input: HouseInput): Promise<string> {
  const id = crypto.randomUUID();
  const now = Date.now();
  await db.transaction("rw", db.houses, db.settings, async () => {
    const last = await db.houses.orderBy("sortOrder").last();
    await db.houses.add({ ...input, id, sortOrder: (last?.sortOrder ?? 0) + 1, createdAt: now, updatedAt: now });
    await setActiveHouse(id);
  });
  notifyLocalChange();
  return id;
}

export async function updateHouse(id: string, input: HouseInput) {
  await db.houses.update(id, { ...input, updatedAt: Date.now() });
  notifyLocalChange();
}

/** Xoá nhà cùng toàn bộ phòng và phiếu thu của nhà đó. */
export async function deleteHouse(id: string) {
  await db.transaction("rw", [db.houses, db.rooms, db.invoices, db.tombstones, db.settings], async () => {
    const roomIds = (await db.rooms.where("houseId").equals(id).primaryKeys()) as string[];
    const invoiceIds = (await db.invoices.where("roomId").anyOf(roomIds).primaryKeys()) as string[];
    await db.invoices.bulkDelete(invoiceIds);
    await db.rooms.bulkDelete(roomIds);
    await db.houses.delete(id);
    await tombstones("invoices", invoiceIds);
    await tombstones("rooms", roomIds);
    await tombstones("houses", [id]);

    const settings = await getDeviceSettings();
    if (settings.activeHouseId === id) {
      const next = await db.houses.orderBy("sortOrder").first();
      await patchDeviceSettings({ activeHouseId: next?.id });
    }
  });
  notifyLocalChange();
}

// ---------- Phòng ----------
export type RoomInput = Pick<
  Room,
  "roomCode" | "tenantName" | "tenantPhone" | "baseRent" | "serviceFee" | "lastElecIndex" | "lastWaterIndex"
>;

export async function addRoom(houseId: string, input: RoomInput): Promise<string> {
  const id = crypto.randomUUID();
  const now = Date.now();
  const last = await db.rooms.orderBy("sortOrder").last();
  await db.rooms.add({ ...input, id, houseId, sortOrder: (last?.sortOrder ?? 0) + 1, createdAt: now, updatedAt: now });
  notifyLocalChange();
  return id;
}

export async function updateRoom(id: string, input: RoomInput) {
  await db.rooms.update(id, { ...input, updatedAt: Date.now() });
  notifyLocalChange();
}

export async function deleteRoom(id: string) {
  await db.transaction("rw", db.rooms, db.invoices, db.tombstones, async () => {
    const invoiceIds = (await db.invoices.where("roomId").equals(id).primaryKeys()) as string[];
    await db.invoices.bulkDelete(invoiceIds);
    await db.rooms.delete(id);
    await tombstones("invoices", invoiceIds);
    await tombstones("rooms", [id]);
  });
  notifyLocalChange();
}

// ---------- Phiếu thu ----------
export type MeterInput = Pick<BillInput, "currElec" | "currWater"> & { extraItems: ExtraItem[] };

/**
 * Tạo/cập nhật phiếu thu tháng `billingMonth` cho phòng.
 * - Phiếu mới: chỉ số cũ = chỉ số cuối của phòng; đơn giá lấy từ nhà trọ của phòng.
 * - Sửa phiếu: giữ nguyên chỉ số cũ & đơn giá đã chốt.
 * - Nếu là phiếu mới nhất của phòng → cập nhật chỉ số cuối của phòng.
 */
export async function upsertInvoice(room: Room, billingMonth: string, input: MeterInput): Promise<Invoice> {
  const invoice = await db.transaction("rw", db.rooms, db.invoices, db.houses, async () => {
    const house = await db.houses.get(room.houseId);
    if (!house) throw new Error("Không tìm thấy nhà trọ của phòng này");

    const now = Date.now();
    const existing = await db.invoices.where({ roomId: room.id, billingMonth }).first();
    const base: BillInput = {
      prevElec: existing?.prevElec ?? room.lastElecIndex,
      prevWater: existing?.prevWater ?? room.lastWaterIndex,
      elecPrice: existing?.elecPrice ?? house.defaultElecPrice,
      waterPrice: existing?.waterPrice ?? house.defaultWaterPrice,
      baseRent: room.baseRent,
      serviceFee: room.serviceFee,
      currElec: input.currElec,
      currWater: input.currWater,
      extraFee: sumExtras(input.extraItems),
    };

    if (base.currElec < base.prevElec || base.currWater < base.prevWater)
      throw new Error("Chỉ số mới phải lớn hơn hoặc bằng chỉ số cũ");
    const totalAmount = calculateBill(base).total;
    if (totalAmount < 0) throw new Error("Tổng tiền không được âm — kiểm tra lại các khoản giảm trừ");

    const invoice: Invoice = {
      ...base,
      id: existing?.id ?? crypto.randomUUID(),
      houseId: room.houseId,
      roomId: room.id,
      roomCode: room.roomCode,
      tenantName: room.tenantName,
      billingMonth,
      extraItems: input.extraItems,
      extraNote: undefined,
      totalAmount,
      status: existing?.status ?? INVOICE_STATUS.UNPAID,
      createdAt: existing?.createdAt ?? now,
      paidAt: existing?.paidAt,
      updatedAt: now,
    };
    await db.invoices.put(invoice);

    const newer = await db.invoices
      .where("roomId")
      .equals(room.id)
      .filter((i) => i.billingMonth > billingMonth)
      .count();
    if (newer === 0)
      await db.rooms.update(room.id, { lastElecIndex: input.currElec, lastWaterIndex: input.currWater, updatedAt: now });

    return invoice;
  });
  notifyLocalChange();
  return invoice;
}

export async function setInvoicePaid(id: string, paid: boolean) {
  const now = Date.now();
  await db.invoices.update(
    id,
    paid ? { status: INVOICE_STATUS.PAID, paidAt: now, updatedAt: now } : { status: INVOICE_STATUS.UNPAID, paidAt: undefined, updatedAt: now },
  );
  notifyLocalChange();
}

/** Xoá phiếu thu và trả chỉ số cuối của phòng về chỉ số cũ nếu đó là phiếu mới nhất. */
export async function deleteInvoice(invoice: Invoice) {
  await db.transaction("rw", db.rooms, db.invoices, db.tombstones, async () => {
    await db.invoices.delete(invoice.id);
    await tombstones("invoices", [invoice.id]);
    const newer = await db.invoices
      .where("roomId")
      .equals(invoice.roomId)
      .filter((i) => i.billingMonth > invoice.billingMonth)
      .count();
    if (newer === 0)
      await db.rooms.update(invoice.roomId, {
        lastElecIndex: invoice.prevElec,
        lastWaterIndex: invoice.prevWater,
        updatedAt: Date.now(),
      });
  });
  notifyLocalChange();
}
