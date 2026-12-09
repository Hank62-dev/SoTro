export type ShareResult = "shared" | "downloaded" | "cancelled";

/** Ưu tiên Web Share API (mở thẳng Zalo/Drive trên mobile), fallback tải file về máy. */
export async function shareOrDownloadFile(blob: Blob, fileName: string, text?: string): Promise<ShareResult> {
  const file = new File([blob], fileName, { type: blob.type });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: fileName, text });
      return "shared";
    } catch (err) {
      if ((err as Error).name === "AbortError") return "cancelled";
      // lỗi khác (VD: trình duyệt không cho share loại file này) → tải về
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
  return "downloaded";
}
