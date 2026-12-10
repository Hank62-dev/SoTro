import { z } from "zod";
import { env } from "@/config/env";

/**
 * Mã hoá đầu-cuối cho đồng bộ: khoá AES-256-GCM sinh từ mật khẩu đồng bộ bằng PBKDF2-SHA256.
 * Mật khẩu và khoá không bao giờ rời khỏi thiết bị; server chỉ thấy ciphertext + tham số sinh khoá (salt, số vòng).
 */

const keyParamsSchema = z.object({
  v: z.literal(1),
  kdf: z.literal("PBKDF2-SHA256"),
  iterations: z.number().int().min(100_000),
  salt: z.string().min(16),
});

const SALT_BYTES = 16;
const IV_BYTES = 12;

export class WrongPassphraseError extends Error {
  constructor() {
    super("Mật khẩu đồng bộ không đúng");
  }
}

export function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

export function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/** Tham số cho một bản đồng bộ mới (salt ngẫu nhiên). Lưu kèm ciphertext trên server. */
export function newKeyParams(): string {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  return JSON.stringify({ v: 1, kdf: "PBKDF2-SHA256", iterations: env.syncKdfIterations, salt: toBase64(salt) });
}

/** Sinh khoá AES (không xuất được) từ mật khẩu. Chậm có chủ đích (~0.5–1s) để chống dò mật khẩu. */
export async function deriveKey(passphrase: string, keyParams: string): Promise<CryptoKey> {
  const params = keyParamsSchema.parse(JSON.parse(keyParams));
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase.normalize("NFC")), "PBKDF2", false, [
    "deriveKey",
  ]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: fromBase64(params.salt), iterations: params.iterations },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/** Kết quả = IV (12 byte) ‖ ciphertext. keyParams được gắn làm AAD để không ghép nhầm tham số. */
export async function encrypt(key: CryptoKey, keyParams: string, plaintext: string): Promise<Uint8Array> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: new TextEncoder().encode(keyParams) },
    key,
    new TextEncoder().encode(plaintext),
  );
  const out = new Uint8Array(IV_BYTES + ct.byteLength);
  out.set(iv);
  out.set(new Uint8Array(ct), IV_BYTES);
  return out;
}

export async function decrypt(key: CryptoKey, keyParams: string, data: Uint8Array<ArrayBuffer>): Promise<string> {
  try {
    const pt = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: data.subarray(0, IV_BYTES), additionalData: new TextEncoder().encode(keyParams) },
      key,
      data.subarray(IV_BYTES),
    );
    return new TextDecoder().decode(pt);
  } catch {
    // GCM xác thực thất bại = sai khoá (sai mật khẩu) hoặc dữ liệu bị sửa.
    throw new WrongPassphraseError();
  }
}
