"use client";

import { toast } from "sonner";
import { CircleCheckIcon, Undo2Icon } from "lucide-react";
import { ConfirmButton } from "@/components/common/confirm-button";
import { INVOICE_STATUS } from "@/config/constants";
import { formatMoney, formatMonth } from "@/lib/format";
import { setInvoicePaid } from "@/lib/repo";
import type { Invoice } from "@/types";

type Props = Omit<React.ComponentProps<typeof ConfirmButton>, "title" | "description" | "confirmLabel" | "onConfirm" | "children"> & {
  invoice: Invoice;
  onDone?: () => void;
  /** Nhãn ngắn cho chỗ hẹp (danh sách). */
  compact?: boolean;
};

/** Đánh dấu đã thu / chưa thu — luôn hỏi lại, hiện rõ phòng, tháng, số tiền để tránh bấm nhầm. */
export function PaidToggleButton({ invoice, onDone, compact, ...button }: Props) {
  const paid = invoice.status === INVOICE_STATUS.PAID;
  const target = `phòng ${invoice.roomCode} (${invoice.tenantName}) tháng ${formatMonth(invoice.billingMonth)}`;

  return (
    <ConfirmButton
      {...button}
      title={paid ? "Chuyển về chưa thu?" : "Xác nhận đã thu tiền?"}
      description={
        <>
          {paid ? "Phiếu " : "Đã nhận đủ "}
          <strong className="text-foreground">{formatMoney(invoice.totalAmount)}</strong> của {target}
          {paid ? " sẽ chuyển về trạng thái chờ thanh toán." : "?"}
        </>
      }
      confirmLabel={paid ? "Chuyển về chưa thu" : "Đã thu tiền"}
      confirmVariant={paid ? "destructive" : "default"}
      onConfirm={async () => {
        await setInvoicePaid(invoice.id, !paid);
        toast.success(paid ? "Đã chuyển về chờ thanh toán" : `Đã thu ${formatMoney(invoice.totalAmount)} phòng ${invoice.roomCode}`);
        onDone?.();
      }}
    >
      {paid ? <Undo2Icon data-icon="inline-start" /> : <CircleCheckIcon data-icon="inline-start" />}
      {compact ? (paid ? "Chưa thu" : "Đã thu") : paid ? "Đánh dấu chưa thu" : "Xác nhận đã thu tiền"}
    </ConfirmButton>
  );
}
