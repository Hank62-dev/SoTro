/** Hằng số nghiệp vụ dùng chung — gom một chỗ, không rải "magic value" trong component. */

export const INVOICE_STATUS = {
  UNPAID: "UNPAID",
  PAID: "PAID",
} as const;
export type InvoiceStatus = (typeof INVOICE_STATUS)[keyof typeof INVOICE_STATUS];

/** Trạng thái hiển thị của một phòng trong tháng đang xem. */
export const ROOM_BILL_STATE = {
  PENDING: "PENDING",
  UNPAID: "UNPAID",
  PAID: "PAID",
} as const;
export type RoomBillState = (typeof ROOM_BILL_STATE)[keyof typeof ROOM_BILL_STATE];

export const ROOM_BILL_STATE_META: Record<RoomBillState, { label: string; shortLabel: string; className: string }> = {
  PENDING: { label: "Chưa chốt số", shortLabel: "Chưa chốt", className: "bg-status-pending/10 text-status-pending" },
  UNPAID: { label: "Chờ thanh toán", shortLabel: "Chờ thu", className: "bg-status-unpaid/10 text-status-unpaid" },
  PAID: { label: "Đã thu", shortLabel: "Đã thu", className: "bg-status-paid/10 text-status-paid" },
};

export const ORDER_STATUS = {
  PENDING: "PENDING",
  PAID: "PAID",
  EXPIRED: "EXPIRED",
} as const;
export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];

export const SETTINGS_ID = "default" as const;
export const DB_NAME = "RentBillLocalDB";
export const DEVICE_ID_STORAGE_KEY = "rentbill.deviceId";
export const PENDING_ORDER_STORAGE_KEY = "rentbill.pendingOrder";
/** Bản cũ lưu tạm mã Pro ở đây khi máy chưa cài đặt — chỉ còn dùng để chuyển sang cấu trúc mới. */
export const LEGACY_PENDING_LICENSE_STORAGE_KEY = "rentbill.pendingLicense";
/** v2: nhiều nhà trọ. Vẫn đọc được file v1 (một nhà). */
export const BACKUP_FORMAT_VERSION = 2;
/** Sheet ẩn trong file Excel xuất ra, chứa bản sao lưu JSON đầy đủ để khôi phục. */
export const EXCEL_BACKUP_SHEET = "_sotro_backup";
/** Excel giới hạn 32.767 ký tự/ô → chia JSON thành nhiều ô. */
export const EXCEL_BACKUP_CHUNK = 30000;
/** Định dạng dữ liệu (trước khi mã hoá) gửi lên mây. */
export const SYNC_PAYLOAD_FORMAT = 1;
export const BACKUP_FILE_PREFIX = "tronhanh-backup";
/** Cạnh dài tối đa của logo nhà trọ sau khi thu nhỏ (px). */
export const HOUSE_LOGO_MAX_PX = 256;
export const LOCALE = "vi-VN";
export const CURRENCY = "VND";

export const ROUTES = {
  home: "/",
  settings: "/settings",
  backup: "/backup",
  report: "/report",
} as const;
