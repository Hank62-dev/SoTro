import { useId } from "react";
import { cn } from "@/lib/utils";

/** Mã phòng đặt trong hình ngôi nhà (màu gradient thương hiệu). Mã dài tự thu nhỏ chữ. */
export function RoomBadge({ code, className }: { code: string; className?: string }) {
  const gradientId = useId();
  const size = code.length <= 4 ? "text-[13px]" : code.length === 5 ? "text-[11px]" : code.length === 6 ? "text-[10px]" : "text-[8.5px]";

  return (
    <div className={cn("relative size-14 shrink-0 drop-shadow-[0_3px_4px_rgb(37_99_235/0.3)]", className)}>
      <svg viewBox="0 0 56 56" className="size-full" aria-hidden>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: "var(--brand-gradient-from)" }} />
            <stop offset="1" style={{ stopColor: "var(--brand-gradient-to)" }} />
          </linearGradient>
        </defs>
        {/* Mái + thân nhà; stroke cùng màu với linejoin tròn để bo các góc */}
        <path
          d="M28 4 L53 25 H47.5 V50 Q47.5 53 44.5 53 H11.5 Q8.5 53 8.5 50 V25 H3 Z"
          fill={`url(#${gradientId})`}
          stroke={`url(#${gradientId})`}
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* Ống khói */}
        <rect x="38" y="8" width="5.5" height="10" rx="1.2" fill={`url(#${gradientId})`} />
      </svg>
      <span
        className={cn(
          "absolute inset-x-[9px] top-[25px] bottom-[4px] flex items-center justify-center truncate font-bold leading-none text-white",
          size,
        )}
      >
        {code}
      </span>
    </div>
  );
}
