/**
 * Thu nhỏ ảnh người dùng chọn (logo nhà trọ) thành data URL gọn nhẹ để lưu trong IndexedDB và đồng bộ.
 * Chọn định dạng nhỏ hơn giữa PNG (giữ nền trong suốt) và WebP.
 */
export async function resizeImageToDataUrl(file: File, maxPx: number): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("File không phải ảnh");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("Không đọc được ảnh này");
  });
  const scale = Math.min(1, maxPx / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const png = canvas.toDataURL("image/png");
  const webp = canvas.toDataURL("image/webp", 0.9);
  return webp.startsWith("data:image/webp") && webp.length < png.length ? webp : png;
}
