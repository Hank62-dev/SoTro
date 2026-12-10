import { z } from "zod";
import { BACKUP_FILE_PREFIX, BACKUP_FORMAT_VERSION, INVOICE_STATUS } from "@/config/constants";
import { db } from "@/lib/db";
import { localDateStamp } from "@/lib/format";
import { getDeviceSettings, patchDeviceSettings } from "@/lib/repo";
import { notifyLocalChange } from "@/lib/sync/events";
import type { House, Invoice, Room, SyncTable } from "@/types";

const nonNeg = z.number().int().nonnegative();

const houseFields = {
  houseName: z.string(),
  bankBin: z.string(),
  bankShortName: z.string(),
  accountNumber: z.string(),
  accountName: z.string(),
  defaultElecPrice: nonNeg,
  defaultWaterPrice: nonNeg,
  defaultServiceFee: nonNeg,
  footerNote: z.string(),
  logo: z.string().optional(),
};

const roomFields = {
  id: z.string(),
  roomCode: z.string(),
  tenantName: z.string(),
  tenantPhone: z.string().optional(),
  baseRent: nonNeg,
  serviceFee: nonNeg,
  lastElecIndex: nonNeg,
  lastWaterIndex: nonNeg,
  sortOrder: z.number(),
  createdAt: z.number(),
};

const invoiceFields = {
  id: z.string(),
  roomId: z.string(),
  roomCode: z.string(),
  tenantName: z.string(),
  billingMonth: z.string().regex(/^\d{4}-\d{2}$/),
  prevElec: nonNeg,
  currElec: nonNeg,
  elecPrice: nonNeg,
  prevWater: nonNeg,
  currWater: nonNeg,
  waterPrice: nonNeg,
  baseRent: nonNeg,
  serviceFee: nonNeg,
  extraFee: z.number().int(),
  extraNote: z.string().optional(),
  extraItems: z.array(z.object({ id: z.string(), label: z.string(), amount: z.number().int() })).optional(),
  totalAmount: z.number().int(),
  status: z.enum([INVOICE_STATUS.UNPAID, INVOICE_STATUS.PAID]),
  createdAt: z.number(),
  paidAt: z.number().optional(),
};

const backupV2Schema = z.object({
  version: z.literal(2),
  exportedAt: z.number(),
  /** Mã Pro của máy xuất file — để máy mới tự kích hoạt (vẫn qua server, tính vào giới hạn thiết bị). */
  licenseKey: z.string().optional(),
  houses: z.array(z.object({ ...houseFields, id: z.string(), sortOrder: z.number(), createdAt: z.number(), updatedAt: z.number() })),
  rooms: z.array(z.object({ ...roomFields, houseId: z.string(), updatedAt: z.number() })),
  invoices: z.array(z.object({ ...invoiceFields, houseId: z.string(), updatedAt: z.number() })),
});
export type BackupFile = z.infer<typeof backupV2Schema>;
export { backupV2Schema };

/** File của bản cũ: một nhà, thông tin nhà nằm trong "settings". */
const backupV1Schema = z.object({
  version: z.literal(1),
  exportedAt: z.number(),
  settings: z.object({ ...houseFields, isPro: z.boolean(), licenseKey: z.string().optional() }).nullable(),
  rooms: z.array(z.object(roomFields)),
  invoices: z.array(z.object(invoiceFields)),
});

function upgradeV1(v1: z.infer<typeof backupV1Schema>): BackupFile {
  const houseId = crypto.randomUUID();
  const t = v1.exportedAt;
  const { isPro, licenseKey, ...house } = v1.settings ?? {
    ...{ houseName: "Nhà trọ", bankBin: "", bankShortName: "", accountNumber: "", accountName: "", footerNote: "" },
    ...{ defaultElecPrice: 0, defaultWaterPrice: 0, defaultServiceFee: 0, isPro: false, licenseKey: undefined },
  };
  return {
    version: 2,
    exportedAt: t,
    licenseKey: isPro ? licenseKey : undefined,
    houses: v1.settings || v1.rooms.length ? [{ ...house, id: houseId, sortOrder: 1, createdAt: t, updatedAt: t }] : [],
    rooms: v1.rooms.map((r) => ({ ...r, houseId, updatedAt: r.createdAt })),
    invoices: v1.invoices.map((i) => ({ ...i, houseId, updatedAt: i.paidAt ?? i.createdAt })),
  };
}

/** Ảnh chụp toàn bộ dữ liệu hiện tại (dùng cho cả JSON lẫn Excel). */
export async function snapshot(): Promise<BackupFile> {
  const settings = await getDeviceSettings();
  return {
    version: BACKUP_FORMAT_VERSION,
    exportedAt: Date.now(),
    licenseKey: settings.isPro ? settings.licenseKey : undefined,
    houses: await db.houses.orderBy("sortOrder").toArray(),
    rooms: await db.rooms.toArray(),
    invoices: await db.invoices.toArray(),
  };
}

export async function exportBackup(): Promise<{ blob: Blob; fileName: string; data: BackupFile }> {
  const data = await snapshot();
  const stamp = localDateStamp(new Date(data.exportedAt));
  return {
    data,
    fileName: `${BACKUP_FILE_PREFIX}-${stamp}.json`,
    blob: new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  };
}

export async function parseBackup(file: File): Promise<BackupFile> {
  let json: unknown;
  try {
    json = JSON.parse(await file.text());
  } catch {
    throw new Error("File không phải JSON hợp lệ");
  }
  return validateBackup(json);
}

/** Kiểm tra + nâng cấp nội dung sao lưu (JSON đã parse) lên định dạng hiện tại. */
export function validateBackup(json: unknown): BackupFile {
  const v2 = backupV2Schema.safeParse(json);
  if (v2.success) return v2.data;
  const v1 = backupV1Schema.safeParse(json);
  if (v1.success) return upgradeV1(v1.data);
  throw new Error("File sao lưu không đúng định dạng hoặc đã bị chỉnh sửa");
}

/**
 * Ghi đè toàn bộ dữ liệu bằng bản sao lưu (trong 1 transaction).
 * - Đang bật đồng bộ: bản khôi phục được coi là bản mới nhất và lan sang các máy khác.
 * - Trạng thái Pro thuộc về THIẾT BỊ, không lấy từ file. Máy chưa Pro mà file có mã → trả về mã
 *   để kích hoạt qua server (tính vào giới hạn thiết bị).
 */
export async function restoreBackup(data: BackupFile): Promise<{ licenseKeyToActivate?: string }> {
  const now = Date.now();
  await db.transaction("rw", [db.houses, db.rooms, db.invoices, db.tombstones, db.settings], async () => {
    const restoredIds = new Set([...data.houses, ...data.rooms, ...data.invoices].map((r) => r.id));
    const gone = async (table: SyncTable, ids: string[]) =>
      db.tombstones.bulkPut(
        ids.filter((id) => !restoredIds.has(id)).map((recordId) => ({ id: `${table}:${recordId}`, table, recordId, deletedAt: now })),
      );
    await gone("houses", (await db.houses.toCollection().primaryKeys()) as string[]);
    await gone("rooms", (await db.rooms.toCollection().primaryKeys()) as string[]);
    await gone("invoices", (await db.invoices.toCollection().primaryKeys()) as string[]);

    await Promise.all([db.houses.clear(), db.rooms.clear(), db.invoices.clear()]);
    const touch = <T extends { updatedAt: number }>(rows: T[]) => rows.map((r) => ({ ...r, updatedAt: now }));
    await db.houses.bulkPut(touch<House>(data.houses));
    await db.rooms.bulkPut(touch<Room>(data.rooms));
    await db.invoices.bulkPut(touch<Invoice>(data.invoices));
    await db.tombstones.bulkDelete([...restoredIds].flatMap((id) => [`houses:${id}`, `rooms:${id}`, `invoices:${id}`]));
    await patchDeviceSettings({ activeHouseId: data.houses[0]?.id });
  });
  notifyLocalChange();

  const settings = await getDeviceSettings();
  return { licenseKeyToActivate: !settings.isPro ? data.licenseKey : undefined };
}
