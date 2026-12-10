"use client";

import { PaidToggleButton } from "@/components/billing/paid-toggle-button";
import { ReceiptCard } from "@/components/billing/receipt-card";
import { ShareImageDrawer } from "@/components/billing/share-image-drawer";
import { INVOICE_STATUS } from "@/config/constants";
import { formatMoney, formatMonth } from "@/lib/format";
import type { Invoice, LandlordSettings } from "@/types";

interface Props {
  invoice: Invoice | null;
  settings: LandlordSettings;
  onOpenChange: (open: boolean) => void;
}

/** Xem trước phiếu thu + gửi ảnh cho khách. */
export function ReceiptDrawer({ invoice, settings, onOpenChange }: Props) {
  if (!invoice) return null;
  const isPaid = invoice.status === INVOICE_STATUS.PAID;

  return (
    <ShareImageDrawer
      open
      onOpenChange={onOpenChange}
      title={`Phiếu thu ${invoice.roomCode}`}
      description="Gửi ảnh này cho khách qua Zalo/Messenger"
      deps={[invoice, settings]}
      fileName={`phieu-thu-${invoice.roomCode}-${invoice.billingMonth}`}
      shareText={`${settings.houseName} - Tiền phòng ${invoice.roomCode} tháng ${formatMonth(invoice.billingMonth)}: ${formatMoney(invoice.totalAmount)}`}
      sendLabel="Gửi phiếu (Zalo, Messenger...)"
      footer={<PaidToggleButton invoice={invoice} variant={isPaid ? "outline" : "secondary"} onDone={() => onOpenChange(false)} />}
    >
      {(ref) => <ReceiptCard ref={ref} invoice={invoice} settings={settings} />}
    </ShareImageDrawer>
  );
}
