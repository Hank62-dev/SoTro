"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CircleCheckIcon, DownloadIcon, RotateCcwIcon, SendIcon, Undo2Icon } from "lucide-react";
import { ReceiptCard } from "@/components/billing/receipt-card";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Spinner } from "@/components/ui/spinner";
import { INVOICE_STATUS } from "@/config/constants";
import { env } from "@/config/env";
import { renderReceiptBlob, shareOrDownloadImage } from "@/lib/export-image";
import { formatMoney, formatMonth } from "@/lib/format";
import { setInvoicePaid } from "@/lib/repo";
import type { Invoice, LandlordSettings } from "@/types";

interface Props {
  invoice: Invoice | null;
  settings: LandlordSettings;
  onOpenChange: (open: boolean) => void;
}

/**
 * Xem trước phiếu thu + gửi ảnh. Ảnh được render sẵn ngay khi mở,
 * để lúc bấm "Gửi" gọi navigator.share() đồng bộ trong cử chỉ người dùng (Safari iOS yêu cầu).
 */
export function ReceiptDrawer({ invoice, settings, onOpenChange }: Props) {
  // Callback ref (state) thay vì useRef: phần tử nằm trong portal của Drawer, chỉ có sau khi drawer mount.
  const [receiptEl, setReceiptEl] = useState<HTMLDivElement | null>(null);
  const [frameEl, setFrameEl] = useState<HTMLDivElement | null>(null);
  const [attempt, setAttempt] = useState(0);
  // Kết quả render gắn với đúng (invoice, settings) đã dùng → tự "reset" khi nội dung đổi, không cần setState trong effect.
  const [render, setRender] = useState<{ invoice: Invoice; settings: LandlordSettings; attempt: number; blob?: Blob; error?: string } | null>(null);
  const current = render && render.invoice === invoice && render.settings === settings && render.attempt === attempt ? render : null;
  const blob = current?.blob ?? null;
  const renderError = current?.error ?? null;
  const [frameWidth, setFrameWidth] = useState<number>(env.receiptWidthPx);
  const [receiptHeight, setReceiptHeight] = useState<number | undefined>();
  const scale = Math.min(1, frameWidth / env.receiptWidthPx);

  // Thu nhỏ bản xem trước cho vừa màn hình hẹp, ảnh xuất ra vẫn đúng kích thước gốc.
  useEffect(() => {
    if (!frameEl || !receiptEl) return;
    const ro = new ResizeObserver(() => {
      setFrameWidth(frameEl.clientWidth);
      setReceiptHeight(receiptEl.offsetHeight);
    });
    ro.observe(frameEl);
    ro.observe(receiptEl);
    return () => ro.disconnect();
  }, [frameEl, receiptEl]);

  useEffect(() => {
    if (!invoice || !receiptEl) return;
    let alive = true;
    renderReceiptBlob(receiptEl)
      .then((blob) => alive && setRender({ invoice, settings, attempt, blob }))
      .catch((e: Error) => alive && setRender({ invoice, settings, attempt, error: e.message }));
    return () => {
      alive = false;
    };
  }, [invoice, settings, receiptEl, attempt]);

  if (!invoice) return null;
  const canShare = typeof navigator.canShare === "function";
  const fileName = `phieu-thu-${invoice.roomCode}-${invoice.billingMonth}`.replace(/[^\w-]/g, "");
  const isPaid = invoice.status === INVOICE_STATUS.PAID;

  async function send() {
    if (!blob || !invoice) return;
    const result = await shareOrDownloadImage(
      blob,
      fileName,
      `${settings.houseName} - Tiền phòng ${invoice.roomCode} tháng ${formatMonth(invoice.billingMonth)}: ${formatMoney(invoice.totalAmount)}`,
    );
    if (result === "downloaded") toast.success("Đã tải ảnh phiếu thu về máy");
  }

  async function togglePaid() {
    if (!invoice) return;
    await setInvoicePaid(invoice.id, !isPaid);
    toast.success(isPaid ? "Đã chuyển về chờ thanh toán" : `Đã thu ${formatMoney(invoice.totalAmount)} phòng ${invoice.roomCode}`);
    onOpenChange(false);
  }

  return (
    <Drawer open={!!invoice} onOpenChange={onOpenChange}>
      <DrawerContent className="data-[vaul-drawer-direction=bottom]:max-h-[94dvh]">
        <DrawerHeader>
          <DrawerTitle>Phiếu thu {invoice.roomCode}</DrawerTitle>
          <DrawerDescription>Gửi ảnh này cho khách qua Zalo/Messenger</DrawerDescription>
        </DrawerHeader>

        <div className="overflow-y-auto px-4">
          {/* frame không có padding → clientWidth đúng bằng vùng hiển thị */}
          <div ref={setFrameEl} className="w-full">
          <div
            className="mx-auto overflow-hidden rounded-xl border shadow-sm"
            style={{ width: env.receiptWidthPx * scale, height: receiptHeight === undefined ? undefined : receiptHeight * scale }}
          >
            <div style={{ transform: `scale(${scale})`, transformOrigin: "top left" }}>
              <ReceiptCard ref={setReceiptEl} invoice={invoice} settings={settings} />
            </div>
          </div>
          </div>
        </div>

        <DrawerFooter className="pb-safe">
          {renderError ? (
            <>
              <p className="text-center text-sm text-destructive">{renderError}. Kiểm tra kết nối mạng.</p>
              <Button size="lg" variant="outline" onClick={() => setAttempt((a) => a + 1)}>
                <RotateCcwIcon data-icon="inline-start" /> Thử lại
              </Button>
            </>
          ) : (
          <Button size="lg" onClick={send} disabled={!blob}>
            {blob ? (canShare ? <SendIcon data-icon="inline-start" /> : <DownloadIcon data-icon="inline-start" />) : <Spinner data-icon="inline-start" />}
            {blob ? "Gửi phiếu (Zalo, Messenger...)" : "Đang tạo ảnh..."}
          </Button>
          )}
          <Button variant={isPaid ? "outline" : "secondary"} onClick={togglePaid}>
            {isPaid ? <Undo2Icon data-icon="inline-start" /> : <CircleCheckIcon data-icon="inline-start" className="text-status-paid" />}
            {isPaid ? "Đánh dấu chưa thu" : "Xác nhận đã thu tiền"}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
