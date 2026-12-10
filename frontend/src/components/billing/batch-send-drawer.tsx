"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { DownloadIcon, RotateCcwIcon, SendIcon } from "lucide-react";
import { ReceiptCard } from "@/components/billing/receipt-card";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { renderReceiptBlob } from "@/lib/export-image";
import { formatMoney, formatMonth } from "@/lib/format";
import { shareOrDownloadFiles } from "@/lib/share";
import type { Invoice, LandlordSettings } from "@/types";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoices: Invoice[];
  settings: LandlordSettings;
  billingMonth: string;
}

/**
 * Gửi hàng loạt (Pro): tạo sẵn ảnh phiếu của mọi phòng chờ thu rồi chia sẻ một lần
 * (VD: vào nhóm Zalo của nhà trọ, hoặc lưu hết về máy). Ảnh render trước để navigator.share() chạy trong cử chỉ bấm.
 */
export function BatchSendDrawer({ open, onOpenChange, invoices, settings, billingMonth }: Props) {
  // Chụp danh sách lúc mở để không đổi giữa chừng khi có phiếu vừa được đánh dấu đã thu.
  const [batch, setBatch] = useState<Invoice[]>([]);
  const [elements, setElements] = useState<(HTMLDivElement | null)[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // Mỗi lần mở → khởi tạo lô mới (điều chỉnh state khi prop đổi, không cần effect)
  const [lastOpen, setLastOpen] = useState(false);
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) {
      setBatch(invoices);
      setElements([]);
      setFiles([]);
      setError(null);
    }
  }

  const ready = batch.length > 0 && elements.filter(Boolean).length === batch.length;

  useEffect(() => {
    if (!open || !ready) return;
    let alive = true;
    (async () => {
      const out: File[] = [];
      for (let i = 0; i < batch.length; i++) {
        const inv = batch[i];
        const blob = await renderReceiptBlob(elements[i]!);
        const name = `phieu-thu-${inv.roomCode}-${inv.billingMonth}`.replace(/[^\w-]/g, "");
        out.push(new File([blob], `${name}.png`, { type: "image/png" }));
        if (!alive) return;
        setFiles([...out]);
      }
    })().catch((e: Error) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [open, ready, batch, elements, attempt]);

  const done = files.length === batch.length && batch.length > 0;
  const total = batch.reduce((s, i) => s + i.totalAmount, 0);
  const canShare = typeof navigator !== "undefined" && typeof navigator.canShare === "function";

  async function send() {
    const r = await shareOrDownloadFiles(files, `${settings.houseName} - Tiền phòng tháng ${formatMonth(billingMonth)}`);
    if (r === "downloaded") toast.success(`Đã tải ${files.length} ảnh phiếu thu về máy`);
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader className="text-left">
          <DrawerTitle>Gửi tất cả phiếu chờ thu</DrawerTitle>
          <DrawerDescription>
            {batch.length} phiếu tháng {formatMonth(billingMonth)} · tổng {formatMoney(total)}. Gửi một lần vào nhóm Zalo của nhà trọ, hoặc lưu hết về máy.
          </DrawerDescription>
        </DrawerHeader>

        <div className="px-4">
          <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={files.length} aria-valuemax={batch.length}>
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${batch.length ? (files.length / batch.length) * 100 : 0}%` }} />
          </div>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            {error ? <span className="text-destructive">{error}. Kiểm tra kết nối mạng.</span> : done ? `Đã tạo xong ${files.length} ảnh` : `Đang tạo ảnh ${files.length}/${batch.length}...`}
          </p>
        </div>

        {/* Phiếu render ngoài màn hình để chụp ảnh đúng kích thước gốc */}
        <div aria-hidden className="pointer-events-none fixed top-0 left-[-10000px]">
          {open &&
            batch.map((inv, i) => (
              <ReceiptCard
                key={inv.id}
                ref={(el) => {
                  if (el && elements[i] !== el) setElements((prev) => Object.assign([...prev], { [i]: el }));
                }}
                invoice={inv}
                settings={settings}
              />
            ))}
        </div>

        <DrawerFooter className="pb-safe">
          {error ? (
            <Button size="lg" variant="outline" onClick={() => { setError(null); setFiles([]); setAttempt((a) => a + 1); }}>
              <RotateCcwIcon data-icon="inline-start" /> Thử lại
            </Button>
          ) : (
            <Button size="lg" onClick={send} disabled={!done}>
              {canShare ? <SendIcon data-icon="inline-start" /> : <DownloadIcon data-icon="inline-start" />}
              {canShare ? `Gửi ${batch.length} ảnh phiếu` : `Tải ${batch.length} ảnh về máy`}
            </Button>
          )}
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
