"use client";

import { useEffect } from "react";
import { env } from "@/config/env";
import { migrateLegacyPendingLicense } from "@/lib/repo";
import { syncNow } from "@/lib/sync/engine";
import { onLocalChange } from "@/lib/sync/events";

/**
 * Chạy đồng bộ nền: khi mở app, khi quay lại app, khi có mạng trở lại, định kỳ khi đang mở,
 * và sau mỗi lần sửa dữ liệu (gom các lần sửa liên tiếp). Chưa bật đồng bộ → không gọi mạng.
 */
export function SyncProvider() {
  useEffect(() => {
    let debounce: ReturnType<typeof setTimeout> | undefined;
    const run = () => void syncNow();
    const runIfVisible = () => document.visibilityState === "visible" && navigator.onLine && run();

    const offLocal = onLocalChange(() => {
      clearTimeout(debounce);
      debounce = setTimeout(run, env.syncDebounceMs);
    });
    void migrateLegacyPendingLicense().finally(run);

    document.addEventListener("visibilitychange", runIfVisible);
    window.addEventListener("online", run);
    const poll = setInterval(runIfVisible, env.syncPollIntervalMs);

    return () => {
      offLocal();
      clearTimeout(debounce);
      clearInterval(poll);
      document.removeEventListener("visibilitychange", runIfVisible);
      window.removeEventListener("online", run);
    };
  }, []);

  return null;
}
