import { env } from "@/config/env";
import { stripDiacritics } from "@/lib/format";

export interface VietQRParams {
  bankBin: string;
  accountNumber: string;
  accountName: string;
  amount: number;
  addInfo: string;
}

export function sanitizeTransferNote(note: string): string {
  return stripDiacritics(note)
    .replace(/[^A-Za-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, env.transferNoteMaxLength);
}

/** Ảnh VietQR động (Quick Link của img.vietqr.io), tham số lấy từ cấu hình. */
export function buildVietQRUrl({ bankBin, accountNumber, accountName, amount, addInfo }: VietQRParams): string {
  const base = env.vietqrImageBaseUrl.replace(/\/+$/, "");
  const account = accountNumber.replace(/\s+/g, "");
  const params = new URLSearchParams({
    amount: String(Math.round(amount)),
    addInfo: sanitizeTransferNote(addInfo),
    accountName,
  });
  return `${base}/${encodeURIComponent(bankBin)}-${encodeURIComponent(account)}-${env.vietqrTemplate}.${env.vietqrImageFormat}?${params}`;
}

/** Nội dung CK tiền phòng: "<mã phòng> T<tháng>" → VD "P101 T12". */
export function rentTransferNote(roomCode: string, billingMonth: string): string {
  const month = Number(billingMonth.split("-")[1]);
  return sanitizeTransferNote(`${roomCode.replace(/[^A-Za-z0-9]/g, "")} T${month}`);
}

/**
 * Nội dung CK gộp nhiều tháng nợ: "P101 T10 T11 T12"; quá dài thì rút gọn thành khoảng "P101 T3 T12".
 * Tháng lấy theo thứ tự tăng dần.
 */
export function debtTransferNote(roomCode: string, billingMonths: string[]): string {
  const code = roomCode.replace(/[^A-Za-z0-9]/g, "");
  const months = [...billingMonths].sort().map((m) => `T${Number(m.split("-")[1])}`);
  const full = `${code} ${months.join(" ")}`;
  if (full.length <= env.transferNoteMaxLength) return sanitizeTransferNote(full);
  return sanitizeTransferNote(`${code} ${months[0]} ${months[months.length - 1]}`);
}
