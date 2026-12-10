import { z } from "zod";
import { BACKUP_FILE_PREFIX, BACKUP_FORMAT_VERSION, INVOICE_STATUS, SETTINGS_ID } from "@/config/constants";
import { db } from "@/lib/db";
import { clearPendingLicenseKey, getPendingLicenseKey } from "@/lib/repo";
import { localDateStamp } from "@/lib/format";

const nonNeg = z.number().int().nonnegative();

const settingsSchema = z.object({
  id: z.literal("default"),
  houseName: z.string(),
  bankBin: z.string(),
  bankShortName: z.string(),
  accountNumber: z.string(),
  accountName: z.string(),
  defaultElecPrice: nonNeg,
  defaultWaterPrice: nonNeg,
  defaultServiceFee: nonNeg,
  footerNote: z.string(),
  isPro: z.boolean(),
  licenseKey: z.string().optional(),
});

const roomSchema = z.object({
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
});

const invoiceSchema = z.object({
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
  totalAmount: z.number().int(),
  status: z.enum([INVOICE_STATUS.UNPAID, INVOICE_STATUS.PAID]),
  createdAt: z.number(),
  paidAt: z.number().optional(),
});

const backupSchema = z.object({
  version: z.literal(BACKUP_FORMAT_VERSION),
  exportedAt: z.number(),
  settings: settingsSchema.nullable(),
  rooms: z.array(roomSchema),
  invoices: z.array(invoiceSchema),
});
export type BackupFile = z.infer<typeof backupSchema>;

/** Ảnh chụp toàn bộ dữ liệu hiện tại (dùng cho cả JSON lẫn Excel). */
export async function snapshot(): Promise<BackupFile> {
  return {
    version: BACKUP_FORMAT_VERSION,
    exportedAt: Date.now(),
    settings: (await db.settings.toCollection().first()) ?? null,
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
  const parsed = backupSchema.safeParse(json);
  if (!parsed.success) throw new Error("File sao lưu không đúng định dạng hoặc đã bị chỉnh sửa");
  return parsed.data;
}

/**
 * Ghi đè toàn bộ dữ liệu hiện tại bằng bản sao lưu (trong 1 transaction).
 * Trạng thái Pro thuộc về THIẾT BỊ (đã kích hoạt với server), không lấy từ file:
 * - Máy này đang Pro → giữ nguyên.
 * - Máy này chưa Pro mà file có mã → trả về mã đó để kích hoạt qua server (tính vào giới hạn thiết bị).
 */
export async function restoreBackup(data: BackupFile): Promise<{ licenseKeyToActivate?: string }> {
  const pending = getPendingLicenseKey();
  let licenseKeyToActivate: string | undefined;

  await db.transaction("rw", db.settings, db.rooms, db.invoices, async () => {
    const current = await db.settings.get(SETTINGS_ID);
    const deviceKey = current?.isPro ? current.licenseKey : (pending ?? undefined);
    await Promise.all([db.settings.clear(), db.rooms.clear(), db.invoices.clear()]);
    if (data.settings) {
      await db.settings.put({ ...data.settings, isPro: !!deviceKey, licenseKey: deviceKey });
      if (!deviceKey && data.settings.isPro) licenseKeyToActivate = data.settings.licenseKey;
    }
    await db.rooms.bulkPut(data.rooms);
    await db.invoices.bulkPut(data.invoices);
  });

  if (data.settings) clearPendingLicenseKey();
  return { licenseKeyToActivate };
}
