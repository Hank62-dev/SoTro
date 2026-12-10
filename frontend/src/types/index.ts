import type { InvoiceStatus } from "@/config/constants";

/** Một nhà trọ: thông tin in trên phiếu thu + đơn giá mặc định. Được đồng bộ giữa các máy. */
export interface House {
  id: string;
  houseName: string;
  bankBin: string;
  /** Tên ngắn ngân hàng (VD "MBBank"), lưu kèm để hiển thị offline. */
  bankShortName: string;
  accountNumber: string;
  accountName: string;
  defaultElecPrice: number;
  defaultWaterPrice: number;
  defaultServiceFee: number;
  footerNote: string;
  /** Logo/ảnh nhà trọ (data URL, đã thu nhỏ) — in ở đầu phiếu thu, bản Pro. */
  logo?: string;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}

/** Trạng thái đồng bộ của thiết bị (khoá giải mã lưu riêng, không nằm ở đây). */
export interface SyncState {
  /** Tham số sinh khoá của bản trên mây mà khoá hiện tại ứng với. */
  keyParams: string;
  /** Phiên bản trên mây đã gộp gần nhất. */
  version: number;
  lastSyncedAt?: number;
}

/** Cấu hình riêng của THIẾT BỊ — không đồng bộ, không nằm trong file sao lưu. */
export interface DeviceSettings {
  id: "default";
  isPro: boolean;
  licenseKey?: string;
  activeHouseId?: string;
  sync?: SyncState;
}

/** Nhà đang chọn + trạng thái Pro của máy: dữ liệu mà form/phiếu thu cần. */
export type LandlordSettings = House & { isPro: boolean };

export interface Room {
  id: string;
  houseId: string;
  roomCode: string;
  tenantName: string;
  tenantPhone?: string;
  baseRent: number;
  serviceFee: number;
  lastElecIndex: number;
  lastWaterIndex: number;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}

export interface Invoice {
  id: string;
  houseId: string;
  roomId: string;
  roomCode: string;
  tenantName: string;
  /** "YYYY-MM" */
  billingMonth: string;
  prevElec: number;
  currElec: number;
  elecPrice: number;
  prevWater: number;
  currWater: number;
  waterPrice: number;
  baseRent: number;
  serviceFee: number;
  /** Tổng các khoản thu thêm/giảm trừ (có thể âm) — giữ để tương thích bản cũ và tính tổng nhanh. */
  extraFee: number;
  /** Bản cũ: ghi chú của khoản khác duy nhất. Phiếu mới dùng `extraItems`. */
  extraNote?: string;
  extraItems?: ExtraItem[];
  totalAmount: number;
  status: InvoiceStatus;
  createdAt: number;
  paidAt?: number;
  updatedAt: number;
}

/** Một khoản thu thêm (amount > 0) hoặc giảm trừ (amount < 0) trên phiếu thu. */
export interface ExtraItem {
  id: string;
  label: string;
  amount: number;
}

export type SyncTable = "houses" | "rooms" | "invoices";

/** Dấu vết bản ghi đã xoá — để khi gộp dữ liệu giữa các máy, bản ghi đã xoá không "sống lại". */
export interface Tombstone {
  /** `${table}:${recordId}` */
  id: string;
  table: SyncTable;
  recordId: string;
  deletedAt: number;
}

/** Khoá AES của đồng bộ: CryptoKey không xuất được, lưu nguyên trong IndexedDB. */
export interface SyncKeyRecord {
  id: "sync";
  key: CryptoKey;
  keyParams: string;
}

/** Ngân hàng từ API VietQR (https://api.vietqr.io/v2/banks). */
export interface Bank {
  bin: string;
  code: string;
  name: string;
  shortName: string;
  logo: string;
  transferSupported: number;
}

export interface BankCache {
  id: "banks";
  fetchedAt: number;
  banks: Bank[];
}
