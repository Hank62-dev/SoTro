import { z } from "zod";
import { env } from "@/config/env";
import { db } from "@/lib/db";
import type { Bank } from "@/types";

const HOUR_MS = 3_600_000;

const responseSchema = z.object({
  data: z.array(
    z.object({
      bin: z.string(),
      code: z.string(),
      name: z.string(),
      shortName: z.string(),
      logo: z.string(),
      transferSupported: z.number(),
    }),
  ),
});

/**
 * Danh sách ngân hàng lấy động từ API VietQR (không hard-code BIN),
 * cache trong IndexedDB để dùng được khi offline.
 */
export async function getBanks(): Promise<Bank[]> {
  const cached = await db.cache.get("banks");
  const fresh = cached && Date.now() - cached.fetchedAt < env.banksCacheHours * HOUR_MS;
  if (fresh) return cached.banks;

  try {
    const res = await fetch(env.vietqrBanksApiUrl);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const banks = responseSchema.parse(await res.json()).data.filter((b) => b.transferSupported === 1);
    await db.cache.put({ id: "banks", fetchedAt: Date.now(), banks });
    return banks;
  } catch (err) {
    if (cached) return cached.banks; // offline → dùng bản cũ
    throw err;
  }
}
