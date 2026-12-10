"use client";

import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { DownloadIcon, RotateCcwIcon, SendIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Spinner } from "@/components/ui/spinner";
import { env } from "@/config/env";
import { renderReceiptBlob, shareOrDownloadImage } from "@/lib/export-image";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description: ReactNode;
  /** Đổi giá trị nào (so sánh ===) thì ảnh được render lại. */
  deps: readonly unknown[];
  fileName: string;
  shareText: string;
  sendLabel: string;
  /** Phiếu cần chụp — gắn `ref` vào phần tử gốc rộng env.receiptWidthPx. */
  children: (ref: (el: HTMLDivElement | null) => void) => ReactNode;
  /** Nút phụ dưới nút gửi. */
  footer?: ReactNode;
}

const sameDeps = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((v, i) => v === b[i]);

/**
 * Xem trước một phiếu (thu nhỏ vừa màn hình) + gửi ảnh. Ảnh được render sẵn ngay khi mở,
 * để lúc bấm "Gửi" gọi navigator.share() đồng bộ trong cử chỉ người dùng (Safari iOS yêu cầu).
 */
export function ShareImageDrawer({ open, onOpenChange, title, description, deps, fileName, shareText, sendLabel, children, footer }: Props) {
  // Callback ref (state) thay vì useRef: phần tử nằm trong portal của Drawer, chỉ có sau khi drawer mount.
  const [cardEl, setCardEl] = useState<HTMLDivElement | null>(null);
  const [frameEl, setFrameEl] = useState<HTMLDivElement | null>(null);
  const [attempt, setAttempt] = useState(0);
  // Kết quả render gắn với đúng deps đã dùng → tự "reset" khi nội dung đổi, không cần setState trong effect.
  const [render, setRender] = useState<{ deps: readonly unknown[]; attempt: number; blob?: Blob; error?: string } | null>(null);
  const current = render && sameDeps(render.deps, deps) && render.attempt === attempt ? render : null;
  const blob = current?.blob ?? null;
  const renderError = current?.error ?? null;
  const [frameWidth, setFrameWidth] = useState<number>(env.receiptWidthPx);
  const [cardHeight, setCardHeight] = useState<number | undefined>();
  const scale = Math.min(1, frameWidth / env.receiptWidthPx);

  // Thu nhỏ bản xem trước cho vừa màn hình hẹp, ảnh xuất ra vẫn đúng kích thước gốc.
  useEffect(() => {
    if (!frameEl || !cardEl) return;
    const ro = new ResizeObserver(() => {
      setFrameWidth(frameEl.clientWidth);
      setCardHeight(cardEl.offsetHeight);
    });
    ro.observe(frameEl);
    ro.observe(cardEl);
    return () => ro.disconnect();
  }, [frameEl, cardEl]);

  useEffect(() => {
    if (!open || !cardEl) return;
    let alive = true;
    renderReceiptBlob(cardEl)
      .then((blob) => alive && setRender({ deps, attempt, blob }))
      .catch((e: Error) => alive && setRender({ deps, attempt, error: e.message }));
    return () => {
      alive = false;
    };
    // deps là danh sách phụ thuộc do nơi gọi truyền vào
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, cardEl, attempt, ...deps]);

  const canShare = typeof navigator !== "undefined" && typeof navigator.canShare === "function";

  async function send() {
    if (!blob) return;
    const result = await shareOrDownloadImage(blob, fileName.replace(/[^\w-]/g, ""), shareText);
    if (result === "downloaded") toast.success("Đã tải ảnh về máy");
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="data-[vaul-drawer-direction=bottom]:max-h-[94dvh]">
        <DrawerHeader>
          <DrawerTitle>{title}</DrawerTitle>
          <DrawerDescription>{description}</DrawerDescription>
        </DrawerHeader>

        <div className="overflow-y-auto px-4">
          {/* frame không có padding → clientWidth đúng bằng vùng hiển thị */}
          <div ref={setFrameEl} className="w-full">
            <div
              className="mx-auto overflow-hidden rounded-xl border shadow-sm"
              style={{ width: env.receiptWidthPx * scale, height: cardHeight === undefined ? undefined : cardHeight * scale }}
            >
              <div style={{ transform: `scale(${scale})`, transformOrigin: "top left" }}>{open && children(setCardEl)}</div>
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
              {blob ? canShare ? <SendIcon data-icon="inline-start" /> : <DownloadIcon data-icon="inline-start" /> : <Spinner data-icon="inline-start" />}
              {blob ? sendLabel : "Đang tạo ảnh..."}
            </Button>
          )}
          {footer}
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
