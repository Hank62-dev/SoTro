import { CURRENCY, LOCALE } from "@/config/constants";

const money = new Intl.NumberFormat(LOCALE, { style: "currency", currency: CURRENCY, maximumFractionDigits: 0 });
const number = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });

export const formatMoney = (v: number) => money.format(v);
export const formatNumber = (v: number) => number.format(v);

/** "3.000.000" → 3000000; chuỗi rỗng → null */
export function parseDigits(raw: string): number | null {
  const digits = raw.replace(/\D/g, "");
  return digits ? Number(digits) : null;
}

/** "YYYY-MM" của thời điểm hiện tại theo giờ máy. */
export function currentBillingMonth(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

/** "YYYY-MM-DD" theo giờ máy (không dùng toISOString vì đó là giờ UTC — lệch ngày ở VN sau 17h). */
export function localDateStamp(date = new Date()): string {
  return `${currentBillingMonth(date)}-${String(date.getDate()).padStart(2, "0")}`;
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  return currentBillingMonth(new Date(y, m - 1 + delta, 1));
}

/** "2026-12" → "12/2026" */
export function formatMonth(month: string): string {
  const [y, m] = month.split("-");
  return `${m}/${y}`;
}

/** Bỏ dấu tiếng Việt — nhiều app ngân hàng không nhận ký tự có dấu trong nội dung CK. */
export function stripDiacritics(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");
}

/** Tên chủ tài khoản theo chuẩn ngân hàng: IN HOA, không dấu. */
export function toBankAccountName(s: string): string {
  return stripDiacritics(s).toUpperCase().replace(/\s+/g, " ").trim();
}

export function formatDateTime(ts: number): string {
  return new Date(ts).toLocaleString(LOCALE);
}
