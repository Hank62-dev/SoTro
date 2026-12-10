"use client";

import { useSyncExternalStore } from "react";
import { syncStore, type SyncStatus } from "@/lib/sync/engine";

const SERVER_SNAPSHOT: SyncStatus = { phase: "off" };

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(syncStore.subscribe, syncStore.getSnapshot, () => SERVER_SNAPSHOT);
}
