"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { SETTINGS_ID } from "@/config/constants";
import { db } from "@/lib/db";

/** `undefined` = đang tải; `null` = chưa có cài đặt. */
export function useSettings() {
  return useLiveQuery(async () => (await db.settings.get(SETTINGS_ID)) ?? null, []);
}

export function useRooms() {
  return useLiveQuery(() => db.rooms.orderBy("sortOrder").toArray(), []);
}

export function useInvoicesOfMonth(billingMonth: string) {
  return useLiveQuery(() => db.invoices.where("billingMonth").equals(billingMonth).toArray(), [billingMonth]);
}
