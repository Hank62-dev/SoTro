"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { getDeviceSettings } from "@/lib/repo";
import type { LandlordSettings } from "@/types";

/** Cấu hình thiết bị (Pro, nhà đang xem, đồng bộ). `undefined` = đang tải. */
export function useDeviceSettings() {
  return useLiveQuery(getDeviceSettings, []);
}

export function useHouses() {
  return useLiveQuery(() => db.houses.orderBy("sortOrder").toArray(), []);
}

/**
 * Nhà trọ đang xem kèm trạng thái Pro. `undefined` = đang tải; `null` = chưa có nhà nào.
 * Nhà đang xem bị xoá (VD: từ máy khác) → tự chuyển sang nhà đầu tiên.
 */
export function useActiveHouse(): LandlordSettings | null | undefined {
  return useLiveQuery(async () => {
    const settings = await getDeviceSettings();
    const house =
      (settings.activeHouseId ? await db.houses.get(settings.activeHouseId) : undefined) ??
      (await db.houses.orderBy("sortOrder").first());
    return house ? { ...house, isPro: settings.isPro } : null;
  }, []);
}

export function useRooms(houseId: string | undefined) {
  return useLiveQuery(
    () => (houseId ? db.rooms.where("houseId").equals(houseId).sortBy("sortOrder") : []),
    [houseId],
  );
}

/** Tổng số phòng ở mọi nhà — giới hạn bản Free tính trên tổng. */
export function useTotalRoomCount() {
  return useLiveQuery(() => db.rooms.count(), []);
}

export function useInvoicesOfMonth(houseId: string | undefined, billingMonth: string) {
  return useLiveQuery(
    () => (houseId ? db.invoices.where("[houseId+billingMonth]").equals([houseId, billingMonth]).toArray() : []),
    [houseId, billingMonth],
  );
}
