import { toBlob } from "html-to-image";
import { env } from "@/config/env";

/** Đợi mọi <img> (VD: QR từ img.vietqr.io) tải xong trước khi chụp DOM. */
async function waitForImages(el: HTMLElement) {
  const imgs = Array.from(el.querySelectorAll("img"));
  await Promise.all(
    imgs.map((img) =>
      img.complete && img.naturalWidth > 0
        ? Promise.resolve()
        : new Promise<void>((resolve, reject) => {
            img.addEventListener("load", () => resolve(), { once: true });
            img.addEventListener("error", () => reject(new Error("Không tải được ảnh QR")), { once: true });
          }),
    ),
  );
}

export async function renderReceiptBlob(element: HTMLElement): Promise<Blob> {
  await waitForImages(element);
  await document.fonts.ready;
  const options = { pixelRatio: env.receiptPixelRatio, backgroundColor: "#ffffff", cacheBust: true };
  // Safari iOS đôi khi trả ảnh thiếu font/ảnh ở lần render đầu → render 2 lần, lấy lần sau.
  await toBlob(element, options);
  const blob = await toBlob(element, options);
  if (!blob) throw new Error("Không thể tạo ảnh phiếu thu");
  return blob;
}

export type ShareResult = "shared" | "downloaded" | "cancelled";

/** Ưu tiên Web Share API (mở thẳng Zalo/Messenger trên mobile), fallback tải PNG trên desktop. */
export async function shareOrDownloadImage(blob: Blob, fileName: string, shareText: string): Promise<ShareResult> {
  const file = new File([blob], `${fileName}.png`, { type: "image/png" });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: fileName, text: shareText });
      return "shared";
    } catch (err) {
      if ((err as Error).name === "AbortError") return "cancelled";
      // lỗi khác → rơi xuống tải file
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${fileName}.png`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
  return "downloaded";
}
