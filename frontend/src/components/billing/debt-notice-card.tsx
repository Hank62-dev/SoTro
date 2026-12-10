import { forwardRef } from "react";
import { InfoLine } from "@/components/billing/receipt-card";
import { env } from "@/config/env";
import { formatMoney, formatMonth } from "@/lib/format";
import { debtNoteOf, type DebtGroup } from "@/lib/reminder";
import { buildVietQRUrl } from "@/lib/vietqr";
import type { LandlordSettings } from "@/types";

interface Props {
  group: DebtGroup;
  settings: LandlordSettings;
}

/**
 * Phiếu nhắc nợ — gộp mọi tháng chưa thu của một phòng, QR chứa đúng tổng nợ.
 * Cùng khổ/màu cố định với phiếu thu vì đây là ảnh gửi cho khách.
 */
export const DebtNoticeCard = forwardRef<HTMLDivElement, Props>(function DebtNoticeCard({ group, settings }, ref) {
  const note = debtNoteOf(group);
  const qrUrl = buildVietQRUrl({
    bankBin: settings.bankBin,
    accountNumber: settings.accountNumber,
    accountName: settings.accountName,
    amount: group.total,
    addInfo: note,
  });
  const invoices = [...group.invoices].sort((a, b) => a.billingMonth.localeCompare(b.billingMonth));

  return (
    <div ref={ref} style={{ width: env.receiptWidthPx }} className="bg-white p-6 font-sans text-[15px] leading-snug text-slate-900">
      <div className="text-center">
        {settings.isPro && settings.logo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={settings.logo} alt="" className="mx-auto mb-2 h-16 max-w-[180px] object-contain" />
        )}
        <div className="text-xl font-bold">{settings.houseName}</div>
        <div>
          <span className="mt-2 inline-block rounded-md bg-amber-100 px-3 py-1 text-sm font-bold tracking-wide text-amber-800 uppercase">
            Phiếu nhắc nợ
          </span>
        </div>
        <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-sm">
          <span className="font-bold">{group.roomCode}</span>
          <span className="text-slate-400">·</span>
          <span>{group.tenantName}</span>
        </div>
      </div>

      <p className="mt-4 text-center text-slate-600">
        Phòng còn {invoices.length} tháng tiền phòng chưa thanh toán. Vui lòng thanh toán sớm giúp chủ nhà nhé!
      </p>

      <div className="mt-4 divide-y divide-dashed divide-slate-300 border-y border-dashed border-slate-300">
        {invoices.map((inv) => (
          <div key={inv.id} className="flex items-center justify-between gap-3 py-2">
            <span className="font-medium">Tiền phòng tháng {formatMonth(inv.billingMonth)}</span>
            <span className="font-semibold tabular-nums">{formatMoney(inv.totalAmount)}</span>
          </div>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between rounded-xl bg-red-50 px-4 py-3">
        <span className="font-semibold">TỔNG CÒN NỢ</span>
        <span className="text-2xl font-bold text-receipt-total tabular-nums">{formatMoney(group.total)}</span>
      </div>

      <div className="mt-5 flex flex-col items-center">
        {/* crossOrigin bắt buộc để Safari iOS cho phép vẽ ảnh ngoài domain lên canvas */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qrUrl} crossOrigin="anonymous" alt="Mã VietQR" width={200} height={200} className="size-[200px] object-contain" />
        <div className="mt-1 text-[13px] text-slate-500">Quét mã để chuyển đúng số tiền và nội dung</div>
        <div className="mt-3 w-full space-y-1 rounded-xl border border-slate-200 p-3 text-sm">
          <InfoLine label="Ngân hàng" value={settings.bankShortName} />
          <InfoLine label="Số TK" value={settings.accountNumber} bold />
          <InfoLine label="Chủ TK" value={settings.accountName} />
          <InfoLine label="Nội dung CK" value={note} bold />
        </div>
      </div>

      <div className="mt-4 text-center text-[13px] text-slate-500">
        Nếu đã thanh toán, vui lòng bỏ qua phiếu này.{settings.isPro && settings.footerNote ? ` ${settings.footerNote}` : ""}
      </div>
    </div>
  );
});
