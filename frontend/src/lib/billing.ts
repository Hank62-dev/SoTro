import type { Invoice } from "@/types";

export interface BillInput {
  prevElec: number;
  currElec: number;
  elecPrice: number;
  prevWater: number;
  currWater: number;
  waterPrice: number;
  baseRent: number;
  serviceFee: number;
  extraFee: number;
}

export interface BillBreakdown {
  elecUsage: number;
  elecAmount: number;
  waterUsage: number;
  waterAmount: number;
  total: number;
}

/** Tính tiền một kỳ. Không làm tròn trung gian: mọi đơn giá đều là số nguyên VND. */
export function calculateBill(i: BillInput): BillBreakdown {
  const elecUsage = Math.max(0, i.currElec - i.prevElec);
  const waterUsage = Math.max(0, i.currWater - i.prevWater);
  const elecAmount = elecUsage * i.elecPrice;
  const waterAmount = waterUsage * i.waterPrice;
  return {
    elecUsage,
    elecAmount,
    waterUsage,
    waterAmount,
    total: i.baseRent + i.serviceFee + i.extraFee + elecAmount + waterAmount,
  };
}

export const breakdownOf = (inv: Invoice) => calculateBill(inv);
