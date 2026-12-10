"use client";

import { useEffect, useState } from "react";
import { TimerIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Còn ít hơn ngưỡng này thì đổi màu cảnh báo. */
const WARNING_MS = 5 * 60_000;

/** Server trả ISO; phòng trường hợp thiếu múi giờ thì hiểu là UTC. */
function parseUtc(iso: string): number {
  return Date.parse(/[zZ]|[+-]\d{2}:?\d{2}$/.test(iso) ? iso : `${iso}Z`);
}

function format(ms: number) {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** Đếm ngược thời hạn của mã thanh toán; hết giờ → gọi onExpired một lần. */
export function PaymentCountdown({ expiresAt, onExpired }: { expiresAt: string; onExpired: () => void }) {
  const deadline = parseUtc(expiresAt);
  const [now, setNow] = useState(() => Date.now());
  const remaining = Math.max(0, deadline - now);

  useEffect(() => {
    const timer = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= deadline) {
        clearInterval(timer);
        onExpired();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [deadline, onExpired]);

  const warning = remaining <= WARNING_MS;
  return (
    <div
      role="timer"
      aria-live="off"
      className={cn(
        "flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm",
        warning ? "border-status-unpaid/40 bg-status-unpaid/10 text-status-unpaid" : "bg-muted/60 text-muted-foreground",
      )}
    >
      <TimerIcon className="size-4 shrink-0" />
      Mã thanh toán hết hạn sau
      <span className="text-base font-bold tabular-nums text-foreground">{format(remaining)}</span>
    </div>
  );
}
