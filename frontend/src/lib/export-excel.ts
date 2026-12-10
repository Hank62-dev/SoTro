import type { Worksheet } from "exceljs";
import { BACKUP_FILE_PREFIX, EXCEL_BACKUP_CHUNK, EXCEL_BACKUP_SHEET, INVOICE_STATUS, ROOM_BILL_STATE_META } from "@/config/constants";
import { env } from "@/config/env";
import type { BackupFile } from "@/lib/backup";
import { calculateBill, extraItemsOf } from "@/lib/billing";
import { formatMonth, formatNumber, localDateStamp } from "@/lib/format";

const MONEY = "#,##0";
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
/** Màu tiêu đề bảng = màu thương hiệu (theme color, dạng ARGB). */
/** Excel lưu ngày giờ không múi giờ → dịch theo offset của máy để hiển thị đúng giờ địa phương. */
const toExcelLocalDate = (ts: number) => new Date(ts - new Date(ts).getTimezoneOffset() * 60_000);
const headerArgb = () => `FF${env.themeColor.replace("#", "").toUpperCase()}`;

function styleSheet(ws: Worksheet, moneyColumns: string[]) {
  const header = ws.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: headerArgb() } };
  header.alignment = { vertical: "middle", wrapText: true };
  header.height = 30;
  ws.views = [{ state: "frozen", ySplit: 1 }];
  if (ws.rowCount > 1) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: ws.columnCount } };
  for (const key of moneyColumns) ws.getColumn(key).numFmt = MONEY;
}

/**
 * Xuất Excel để xem/in/gửi kế toán. Kèm sheet ẩn chứa bản sao lưu đầy đủ → chọn lại file này ở mục
 * "Khôi phục" là lấy lại được toàn bộ dữ liệu (xem lib/import-excel.ts).
 * ExcelJS (~1MB) được tải động khi bấm xuất, không làm nặng lần mở app.
 */
export async function exportExcel(data: BackupFile): Promise<{ blob: Blob; fileName: string }> {
  const { Workbook } = await import("exceljs");
  const wb = new Workbook();
  wb.creator = env.appName;
  wb.created = new Date(data.exportedAt);

  const houseName = new Map(data.houses.map((h) => [h.id, h.houseName]));
  const houseOrder = new Map(data.houses.map((h) => [h.id, h.sortOrder]));
  const roomOrder = new Map(data.rooms.map((r) => [r.id, r.sortOrder]));
  const byHouse = (a: { houseId: string }, b: { houseId: string }) => (houseOrder.get(a.houseId) ?? 0) - (houseOrder.get(b.houseId) ?? 0);
  const invoices = [...data.invoices].sort(
    (a, b) =>
      b.billingMonth.localeCompare(a.billingMonth) ||
      byHouse(a, b) ||
      (roomOrder.get(a.roomId) ?? 0) - (roomOrder.get(b.roomId) ?? 0),
  );

  // --- Sheet 1: Tổng hợp theo tháng ---
  const summary = wb.addWorksheet("Tổng hợp tháng");
  summary.columns = [
    { header: "Tháng", key: "month", width: 12 },
    { header: "Nhà trọ", key: "house", width: 22 },
    { header: "Số phiếu", key: "count", width: 10 },
    { header: "Phải thu", key: "expected", width: 16 },
    { header: "Đã thu", key: "collected", width: 16 },
    { header: "Còn nợ", key: "debt", width: 16 },
  ];
  // Mỗi dòng = một nhà trong một tháng (invoices đã sắp theo tháng rồi theo nhà).
  const byMonth = new Map<string, { month: string; houseId: string; count: number; expected: number; collected: number }>();
  for (const i of invoices) {
    const k = `${i.billingMonth}|${i.houseId}`;
    const m = byMonth.get(k) ?? { month: i.billingMonth, houseId: i.houseId, count: 0, expected: 0, collected: 0 };
    m.count += 1;
    m.expected += i.totalAmount;
    if (i.status === INVOICE_STATUS.PAID) m.collected += i.totalAmount;
    byMonth.set(k, m);
  }
  for (const { month, houseId, ...m } of byMonth.values())
    summary.addRow({ month: formatMonth(month), house: houseName.get(houseId) ?? "", ...m, debt: m.expected - m.collected });
  styleSheet(summary, ["expected", "collected", "debt"]);

  // --- Sheet 2: Chi tiết phiếu thu ---
  const inv = wb.addWorksheet("Phiếu thu");
  inv.columns = [
    { header: "Tháng", key: "month", width: 10 },
    { header: "Nhà trọ", key: "house", width: 20 },
    { header: "Phòng", key: "room", width: 10 },
    { header: "Khách thuê", key: "tenant", width: 22 },
    { header: "Điện cũ", key: "prevElec", width: 10 },
    { header: "Điện mới", key: "currElec", width: 10 },
    { header: "Số kWh", key: "elecUsage", width: 9 },
    { header: "Giá điện", key: "elecPrice", width: 10 },
    { header: "Tiền điện", key: "elecAmount", width: 13 },
    { header: "Nước cũ", key: "prevWater", width: 10 },
    { header: "Nước mới", key: "currWater", width: 10 },
    { header: "Số m³", key: "waterUsage", width: 8 },
    { header: "Giá nước", key: "waterPrice", width: 10 },
    { header: "Tiền nước", key: "waterAmount", width: 13 },
    { header: "Tiền phòng", key: "baseRent", width: 14 },
    { header: "Dịch vụ", key: "serviceFee", width: 12 },
    { header: "Thu thêm / giảm trừ", key: "extraFee", width: 14 },
    { header: "Chi tiết khoản khác", key: "extraNote", width: 32 },
    { header: "Tổng cộng", key: "total", width: 15 },
    { header: "Trạng thái", key: "status", width: 15 },
    { header: "Ngày thu", key: "paidAt", width: 18 },
  ];
  for (const i of invoices) {
    const b = calculateBill(i);
    inv.addRow({
      month: formatMonth(i.billingMonth),
      house: houseName.get(i.houseId) ?? "",
      room: i.roomCode,
      tenant: i.tenantName,
      prevElec: i.prevElec,
      currElec: i.currElec,
      elecUsage: b.elecUsage,
      elecPrice: i.elecPrice,
      elecAmount: b.elecAmount,
      prevWater: i.prevWater,
      currWater: i.currWater,
      waterUsage: b.waterUsage,
      waterPrice: i.waterPrice,
      waterAmount: b.waterAmount,
      baseRent: i.baseRent,
      serviceFee: i.serviceFee,
      extraFee: i.extraFee,
      extraNote: extraItemsOf(i).map((x) => `${x.label}: ${x.amount > 0 ? "+" : ""}${formatNumber(x.amount)}`).join("; "),
      total: i.totalAmount,
      status: ROOM_BILL_STATE_META[i.status].label,
      paidAt: i.paidAt ? toExcelLocalDate(i.paidAt) : null,
    });
  }
  styleSheet(inv, ["elecPrice", "elecAmount", "waterPrice", "waterAmount", "baseRent", "serviceFee", "extraFee", "total"]);
  inv.getColumn("total").font = { bold: true };
  inv.getColumn("paidAt").numFmt = "dd/mm/yyyy hh:mm";

  // --- Sheet 3: Danh sách phòng ---
  const rooms = wb.addWorksheet("Phòng");
  rooms.columns = [
    { header: "Nhà trọ", key: "house", width: 20 },
    { header: "Phòng", key: "roomCode", width: 10 },
    { header: "Khách thuê", key: "tenantName", width: 22 },
    { header: "SĐT", key: "tenantPhone", width: 14 },
    { header: "Tiền phòng", key: "baseRent", width: 14 },
    { header: "Dịch vụ", key: "serviceFee", width: 12 },
    { header: "Chỉ số điện cuối", key: "lastElecIndex", width: 16 },
    { header: "Chỉ số nước cuối", key: "lastWaterIndex", width: 16 },
  ];
  for (const r of [...data.rooms].sort((a, b) => byHouse(a, b) || a.sortOrder - b.sortOrder))
    rooms.addRow({ ...r, house: houseName.get(r.houseId) ?? "", tenantPhone: r.tenantPhone ?? "" });
  styleSheet(rooms, ["baseRent", "serviceFee"]);

  // --- Sheet ẩn: bản sao lưu JSON đầy đủ (veryHidden: không hiện cả trong menu "Bỏ ẩn" của Excel) ---
  const hidden = wb.addWorksheet(EXCEL_BACKUP_SHEET, { state: "veryHidden" });
  const json = JSON.stringify(data);
  for (let i = 0; i < json.length; i += EXCEL_BACKUP_CHUNK) hidden.addRow([json.slice(i, i + EXCEL_BACKUP_CHUNK)]);

  const buffer = await wb.xlsx.writeBuffer();
  const stamp = localDateStamp(new Date(data.exportedAt));
  return { blob: new Blob([buffer], { type: XLSX_MIME }), fileName: `${BACKUP_FILE_PREFIX}-${stamp}.xlsx` };
}
