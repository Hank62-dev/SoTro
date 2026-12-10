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

/** Chia sẻ text (tin nhắn) qua Web Share; không hỗ trợ → chép vào bộ nhớ tạm. */
export async function shareOrCopyText(text: string): Promise<"shared" | "copied" | "cancelled"> {
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ text });
      return "shared";
    } catch (err) {
      if ((err as Error).name === "AbortError") return "cancelled";
    }
  }
  await navigator.clipboard.writeText(text);
  return "copied";
}

/** Gửi nhiều file một lần (VD: ảnh phiếu cả nhà vào nhóm Zalo); không hỗ trợ → tải lần lượt về máy. */
export async function shareOrDownloadFiles(files: File[], text?: string): Promise<ShareResult> {
  if (navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files, text });
      return "shared";
    } catch (err) {
      if ((err as Error).name === "AbortError") return "cancelled";
    }
  }
  for (const file of files) {
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    // Trình duyệt chặn tải dồn dập → giãn nhịp
    await new Promise((r) => setTimeout(r, 300));
  }
  return "downloaded";
}
