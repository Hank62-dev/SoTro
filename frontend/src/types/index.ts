import type { InvoiceStatus } from "@/config/constants";

export interface LandlordSettings {
  id: "default";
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
  isPro: boolean;
  licenseKey?: string;
}

export interface Room {
  id: string;
  roomCode: string;
  tenantName: string;
  tenantPhone?: string;
  baseRent: number;
  serviceFee: number;
  lastElecIndex: number;
  lastWaterIndex: number;
  sortOrder: number;
  createdAt: number;
}

export interface Invoice {
  id: string;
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
  extraFee: number;
  extraNote?: string;
  totalAmount: number;
  status: InvoiceStatus;
  createdAt: number;
  paidAt?: number;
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
