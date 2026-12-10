import type { CellValue, Worksheet } from "exceljs";
import { BACKUP_FORMAT_VERSION, EXCEL_BACKUP_SHEET, INVOICE_STATUS, ROOM_BILL_STATE_META } from "@/config/constants";
import { backupV2Schema, validateBackup, type BackupFile } from "@/lib/backup";
import { calculateBill, sumExtras } from "@/lib/billing";
import { db } from "@/lib/db";
import { stripDiacritics } from "@/lib/format";
import type { ExtraItem, House, Invoice, Room } from "@/types";

export interface ExcelImportResult {
  data: BackupFile;
  /** true = có sheet sao lưu ẩn (khôi phục đầy đủ); false = dựng lại từ các sheet nhìn thấy. */
  exact: boolean;
  warnings: string[];
}

/** Chuẩn hoá tiêu đề cột để so khớp: bỏ dấu, thường, gọn khoảng trắng. */
const norm = (s: string) => stripDiacritics(s).toLowerCase().replace(/\s+/g, " ").trim();

function cellText(v: CellValue): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((t) => t.text).join("");
    if ("result" in v) return cellText(v.result as CellValue);
    if ("text" in v) return String(v.text);
    return "";
  }
  return String(v).trim();
}

/** Số tiền/chỉ số: nhận cả số thật lẫn chữ kiểu "3.500" hay "-100.000 đ". */
function cellNumber(v: CellValue): number {
  if (typeof v === "number") return Math.round(v);
  if (v && typeof v === "object" && "result" in v) return cellNumber(v.result as CellValue);
  const t = cellText(v);
  const n = Number(t.replace(/[^\d-]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

/** "12/2026" | "2026-12" | ô ngày tháng → "2026-12". */
function cellMonth(v: CellValue): string | null {
  if (v instanceof Date) return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, "0")}`;
  const t = cellText(v);
  let m = t.match(/^(\d{1,2})\s*[/.-]\s*(\d{4})$/);
  if (m) return `${m[2]}-${m[1].padStart(2, "0")}`;
  m = t.match(/^(\d{4})\s*[/.-]\s*(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}`;
  return null;
}

/** Excel lưu giờ địa phương như UTC (xem export-excel) → dịch ngược lại. */
function cellTimestamp(v: CellValue): number | undefined {
  if (!(v instanceof Date)) return undefined;
  return v.getTime() + new Date(v).getTimezoneOffset() * 60_000;
}

/** Đọc sheet thành các dòng {tiêu đề chuẩn hoá → giá trị ô}. */
function readRows(ws: Worksheet): Map<string, CellValue>[] {
  const headers: string[] = [];
  ws.getRow(1).eachCell({ includeEmpty: true }, (cell, col) => (headers[col] = norm(cellText(cell.value))));
  const rows: Map<string, CellValue>[] = [];
  ws.eachRow((row, i) => {
    if (i === 1) return;
    const map = new Map<string, CellValue>();
    row.eachCell({ includeEmpty: false }, (cell, col) => headers[col] && map.set(headers[col], cell.value));
    if (map.size) rows.push(map);
  });
  return rows;
}

const pick = (row: Map<string, CellValue>, ...names: string[]): CellValue => {
  for (const n of names) {
    const v = row.get(norm(n));
    if (v !== undefined && v !== null && cellText(v) !== "") return v;
  }
  return null;
};

function findSheet(wb: { worksheets: Worksheet[] }, ...names: string[]) {
  const wanted = names.map(norm);
  return wb.worksheets.find((w) => wanted.includes(norm(w.name)));
}

/** "Rác: +50.000; Giảm giá: -100.000" → các khoản; không khớp tổng thì gộp thành 1 khoản. */
function parseExtras(detail: string, extraFee: number): ExtraItem[] {
  const items = detail
    .split(";")
    .map((part) => part.match(/^(.*):\s*([+-]?[\d.,\s]+)$/))
    .filter((m): m is RegExpMatchArray => !!m)
    .map((m) => ({ id: crypto.randomUUID(), label: m[1].trim() || "Khoản khác", amount: Number(m[2].replace(/[^\d-]/g, "")) }));
  if (items.length && sumExtras(items) === extraFee) return items;
  return extraFee ? [{ id: crypto.randomUUID(), label: detail.trim() || (extraFee > 0 ? "Thu thêm" : "Giảm trừ"), amount: extraFee }] : [];
}

const statusOf = (v: CellValue) => {
  const t = norm(cellText(v));
  return t === norm(ROOM_BILL_STATE_META.PAID.label) || t === "paid" || t === "da thanh toan" ? INVOICE_STATUS.PAID : INVOICE_STATUS.UNPAID;
};

/**
 * Đọc file Excel để khôi phục.
 * 1) File do app xuất (có sheet ẩn) → khôi phục y nguyên như file JSON.
 * 2) File cũ / tự điền theo mẫu (sheet "Phòng" và/hoặc "Phiếu thu") → dựng lại phòng & phiếu thu;
 *    tài khoản ngân hàng lấy từ nhà trùng tên đang có trên máy.
 */
export async function parseExcelBackup(file: File): Promise<ExcelImportResult> {
  const { Workbook } = await import("exceljs");
  const wb = new Workbook();
  try {
    await wb.xlsx.load(await file.arrayBuffer());
  } catch {
    throw new Error("Không đọc được file Excel (chỉ hỗ trợ .xlsx)");
  }

  const hidden = wb.getWorksheet(EXCEL_BACKUP_SHEET);
  if (hidden) {
    let json = "";
    hidden.eachRow((row) => (json += cellText(row.getCell(1).value)));
    try {
      return { data: validateBackup(JSON.parse(json)), exact: true, warnings: [] };
    } catch {
      // Sheet ẩn hỏng (VD: bị sửa tay) → thử dựng lại từ các sheet nhìn thấy
    }
  }
  return rebuildFromSheets(wb);
}

async function rebuildFromSheets(wb: { worksheets: Worksheet[] }): Promise<ExcelImportResult> {
  const roomSheet = findSheet(wb, "Phòng", "Phong", "Rooms");
  const invoiceSheet = findSheet(wb, "Phiếu thu", "Phieu thu", "Invoices");
  if (!roomSheet && !invoiceSheet) throw new Error('File Excel không có sheet "Phòng" hoặc "Phiếu thu" của Sổ Trọ');

  const now = Date.now();
  const warnings: string[] = [];
  const existing = await db.houses.toArray();
  const DEFAULT_HOUSE = "Nhà trọ của tôi";

  // --- Nhà trọ: theo tên, lấy tài khoản từ nhà trùng tên trên máy ---
  const houses = new Map<string, House>();
  const houseOf = (nameCell: CellValue): House => {
    const name = cellText(nameCell) || DEFAULT_HOUSE;
    const key = norm(name);
    let h = houses.get(key);
    if (!h) {
      const match = existing.find((e) => norm(e.houseName) === key) ?? (existing.length === 1 && name === DEFAULT_HOUSE ? existing[0] : undefined);
      h = match
        ? { ...match, updatedAt: now }
        : {
            id: crypto.randomUUID(),
            houseName: name,
            bankBin: "",
            bankShortName: "",
            accountNumber: "",
            accountName: "",
            defaultElecPrice: 0,
            defaultWaterPrice: 0,
            defaultServiceFee: 0,
            footerNote: "",
            sortOrder: houses.size,
            createdAt: now,
            updatedAt: now,
          };
      if (!match) warnings.push(`Nhà "${name}" chưa có tài khoản ngân hàng — vào Cài đặt để bổ sung trước khi gửi phiếu.`);
      houses.set(key, h);
    }
    return h;
  };

  // --- Phòng ---
  const rooms = new Map<string, Room>(); // key: houseId|mã phòng
  const roomKey = (houseId: string, code: string) => `${houseId}|${norm(code)}`;
  const ensureRoom = (house: House, code: string, init: Partial<Room>): Room => {
    const k = roomKey(house.id, code);
    let r = rooms.get(k);
    if (!r) {
      r = {
        id: crypto.randomUUID(),
        houseId: house.id,
        roomCode: code,
        tenantName: "",
        baseRent: 0,
        serviceFee: 0,
        lastElecIndex: 0,
        lastWaterIndex: 0,
        sortOrder: [...rooms.values()].filter((x) => x.houseId === house.id).length,
        createdAt: now,
        updatedAt: now,
        ...init,
      };
      rooms.set(k, r);
    }
    return r;
  };

  const fromRoomSheet = new Set<string>();
  for (const row of roomSheet ? readRows(roomSheet) : []) {
    const code = cellText(pick(row, "Phòng", "Mã phòng"));
    if (!code) continue;
    const phone = cellText(pick(row, "SĐT", "Số điện thoại"));
    const created = ensureRoom(houseOf(pick(row, "Nhà trọ")), code, {
      tenantName: cellText(pick(row, "Khách thuê", "Tên khách")),
      ...(phone ? { tenantPhone: phone } : {}),
      baseRent: Math.max(0, cellNumber(pick(row, "Tiền phòng"))),
      serviceFee: Math.max(0, cellNumber(pick(row, "Dịch vụ", "Phí dịch vụ"))),
      lastElecIndex: Math.max(0, cellNumber(pick(row, "Chỉ số điện cuối", "Điện"))),
      lastWaterIndex: Math.max(0, cellNumber(pick(row, "Chỉ số nước cuối", "Nước"))),
    });
    fromRoomSheet.add(created.id);
  }

  // --- Phiếu thu ---
  const invoices = new Map<string, Invoice>(); // key: roomId|tháng (trùng thì lấy dòng sau)
  let skipped = 0;
  for (const row of invoiceSheet ? readRows(invoiceSheet) : []) {
    const month = cellMonth(pick(row, "Tháng"));
    const code = cellText(pick(row, "Phòng", "Mã phòng"));
    if (!month || !code) {
      skipped++;
      continue;
    }
    const house = houseOf(pick(row, "Nhà trọ"));
    const tenantName = cellText(pick(row, "Khách thuê", "Tên khách"));
    const room = ensureRoom(house, code, { tenantName });
    const base = {
      prevElec: Math.max(0, cellNumber(pick(row, "Điện cũ"))),
      currElec: Math.max(0, cellNumber(pick(row, "Điện mới"))),
      elecPrice: Math.max(0, cellNumber(pick(row, "Giá điện"))),
      prevWater: Math.max(0, cellNumber(pick(row, "Nước cũ"))),
      currWater: Math.max(0, cellNumber(pick(row, "Nước mới"))),
      waterPrice: Math.max(0, cellNumber(pick(row, "Giá nước"))),
      baseRent: Math.max(0, cellNumber(pick(row, "Tiền phòng"))),
      serviceFee: Math.max(0, cellNumber(pick(row, "Dịch vụ", "Phí dịch vụ"))),
      extraFee: cellNumber(pick(row, "Thu thêm / giảm trừ", "Khoản khác")),
    };
    const extraItems = parseExtras(cellText(pick(row, "Chi tiết khoản khác", "Ghi chú")), base.extraFee);
    const status = statusOf(pick(row, "Trạng thái"));
    const totalCell = pick(row, "Tổng cộng", "Tổng");
    const paidAt = status === INVOICE_STATUS.PAID ? (cellTimestamp(pick(row, "Ngày thu")) ?? now) : undefined;
    invoices.set(`${room.id}|${month}`, {
      id: crypto.randomUUID(),
      houseId: house.id,
      roomId: room.id,
      roomCode: code,
      tenantName: tenantName || room.tenantName,
      billingMonth: month,
      ...base,
      extraItems,
      // Ô tổng có sẵn thì tin theo file; trống thì tự tính
      totalAmount: totalCell !== null ? cellNumber(totalCell) : calculateBill(base).total,
      status,
      createdAt: now,
      updatedAt: now,
      ...(paidAt ? { paidAt } : {}),
    });
  }
  if (skipped) warnings.push(`Bỏ qua ${skipped} dòng phiếu thu thiếu tháng hoặc mã phòng.`);

  // Phòng chưa có chỉ số / giá: lấy theo phiếu mới nhất; nhà chưa có đơn giá: lấy theo phiếu mới nhất
  const latest = [...invoices.values()].sort((a, b) => a.billingMonth.localeCompare(b.billingMonth));
  for (const inv of latest) {
    const r = [...rooms.values()].find((x) => x.id === inv.roomId)!;
    if (!fromRoomSheet.has(r.id)) Object.assign(r, { lastElecIndex: inv.currElec, lastWaterIndex: inv.currWater, baseRent: inv.baseRent, serviceFee: inv.serviceFee, tenantName: inv.tenantName });
    const h = [...houses.values()].find((x) => x.id === inv.houseId)!;
    if (!existing.some((e) => e.id === h.id)) Object.assign(h, { defaultElecPrice: inv.elecPrice, defaultWaterPrice: inv.waterPrice, defaultServiceFee: inv.serviceFee });
  }
  for (const r of rooms.values()) if (!r.tenantName) r.tenantName = "Khách";

  if (!rooms.size) throw new Error("Không tìm thấy phòng nào trong file Excel");

  const data = backupV2Schema.parse({
    version: BACKUP_FORMAT_VERSION,
    exportedAt: now,
    houses: [...houses.values()],
    rooms: [...rooms.values()],
    invoices: [...invoices.values()],
  });
  return { data, exact: false, warnings };
}
