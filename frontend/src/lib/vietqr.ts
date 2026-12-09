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
