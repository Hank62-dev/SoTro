import { forwardRef } from "react";
import { env } from "@/config/env";
import { calculateBill, extraItemsOf } from "@/lib/billing";
import { formatMoney, formatMonth, formatNumber } from "@/lib/format";
import { buildVietQRUrl, rentTransferNote } from "@/lib/vietqr";
import type { Invoice, LandlordSettings } from "@/types";

interface Props {
  invoice: Invoice;
  settings: LandlordSettings;
}

function Row({ label, detail, amount, signed }: { label: string; detail?: string; amount: number; signed?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2">
      <div className="min-w-0">
        <div className="font-medium">{label}</div>
        {detail && <div className="text-[13px] text-slate-500">{detail}</div>}
      </div>
      <div className={`shrink-0 font-semibold tabular-nums ${signed && amount < 0 ? "text-emerald-600" : ""}`}>
        {signed ? `${amount < 0 ? "−" : "+"}${formatMoney(Math.abs(amount))}` : formatMoney(amount)}
      </div>
    </div>
  );
}

/**
 * Phiếu báo tiền phòng — chiều rộng cố định (cấu hình) để ảnh xuất ra sắc nét, Zalo không nén mờ chữ.
 * Dùng màu cố định (không theo dark mode) vì đây là ảnh gửi cho khách.
 */
export const ReceiptCard = forwardRef<HTMLDivElement, Props>(function ReceiptCard({ invoice, settings }, ref) {
  const b = calculateBill(invoice);
  const note = rentTransferNote(invoice.roomCode, invoice.billingMonth);
  const qrUrl = buildVietQRUrl({
    bankBin: settings.bankBin,
    accountNumber: settings.accountNumber,
    accountName: settings.accountName,
    amount: invoice.totalAmount,
    addInfo: note,
  });

  return (
    <div
      ref={ref}
      style={{ width: env.receiptWidthPx }}
      className="bg-white p-6 font-sans text-[15px] leading-snug text-slate-900"
    >
      {/* Header */}
      <div className="text-center">
        {settings.isPro && settings.logo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={settings.logo} alt="" className="mx-auto mb-2 h-16 max-w-[180px] object-contain" />
        )}
        <div className="text-xl font-bold">{settings.houseName}</div>
        <div className="mt-1 text-slate-600">Phiếu báo tiền phòng tháng {formatMonth(invoice.billingMonth)}</div>
        <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-sm">
          <span className="font-bold">{invoice.roomCode}</span>
          <span className="text-slate-400">·</span>
          <span>{invoice.tenantName}</span>
        </div>
      </div>

      {/* Bảng kê */}
      <div className="mt-5 divide-y divide-dashed divide-slate-300 border-y border-dashed border-slate-300">
        <Row label="Tiền phòng" amount={invoice.baseRent} />
        <Row
          label="Tiền điện"
          detail={`${formatNumber(invoice.prevElec)} → ${formatNumber(invoice.currElec)} = ${formatNumber(b.elecUsage)} kWh × ${formatNumber(invoice.elecPrice)}đ`}
          amount={b.elecAmount}
        />
        <Row
          label="Tiền nước"
          detail={`${formatNumber(invoice.prevWater)} → ${formatNumber(invoice.currWater)} = ${formatNumber(b.waterUsage)} m³ × ${formatNumber(invoice.waterPrice)}đ`}
          amount={b.waterAmount}
        />
        {invoice.serviceFee > 0 && <Row label="Dịch vụ (rác, wifi...)" amount={invoice.serviceFee} />}
        {extraItemsOf(invoice).map((x) => (
          <Row key={x.id} label={x.label} amount={x.amount} signed />
        ))}
      </div>

      {/* Tổng */}
      <div className="mt-4 flex items-center justify-between rounded-xl bg-red-50 px-4 py-3">
        <span className="font-semibold">TỔNG CỘNG</span>
        <span className="text-2xl font-bold text-receipt-total tabular-nums">{formatMoney(invoice.totalAmount)}</span>
      </div>

      {/* VietQR */}
      <div className="mt-5 flex flex-col items-center">
        {/* crossOrigin bắt buộc để Safari iOS cho phép vẽ ảnh ngoài domain lên canvas */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qrUrl} crossOrigin="anonymous" alt="Mã VietQR" width={200} height={200} className="size-[200px] object-contain" />
        <div className="mt-3 w-full space-y-1 rounded-xl border border-slate-200 p-3 text-sm">
          <InfoLine label="Ngân hàng" value={settings.bankShortName} />
          <InfoLine label="Số TK" value={settings.accountNumber} bold />
          <InfoLine label="Chủ TK" value={settings.accountName} />
          <InfoLine label="Nội dung CK" value={note} bold />
        </div>
      </div>

      {/* Footer */}
      <div className="mt-4 text-center text-[13px] text-slate-500">
        {settings.isPro ? settings.footerNote : env.watermarkText}
      </div>
    </div>
  );
});

export function InfoLine({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-slate-500">{label}</span>
      <span className={bold ? "font-bold" : "font-medium"}>{value}</span>
    </div>
  );
}
