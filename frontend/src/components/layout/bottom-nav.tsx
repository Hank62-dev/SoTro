"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartColumnIcon, DatabaseBackupIcon, HouseIcon, SettingsIcon, type LucideIcon } from "lucide-react";
import { ROUTES } from "@/config/constants";
import { cn } from "@/lib/utils";

const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: ROUTES.home, label: "Phòng", icon: HouseIcon },
  { href: ROUTES.report, label: "Báo cáo", icon: ChartColumnIcon },
  { href: ROUTES.settings, label: "Cài đặt", icon: SettingsIcon },
  { href: ROUTES.backup, label: "Sao lưu", icon: DatabaseBackupIcon },
];

/**
 * Thanh điều hướng nổi (mount một lần ở layout nên giữ nguyên khi chuyển trang):
 * một nút tròn gradient nhô lên, trượt tới tab đang chọn.
 */
export function BottomNav() {
  const pathname = usePathname();
  const index = NAV.findIndex((n) => n.href === pathname);
  if (index < 0) return null;

  return (
    <nav className="pb-safe pointer-events-none fixed inset-x-0 bottom-0 z-30">
      <ul className="pointer-events-auto relative mx-auto mb-3 grid h-[4.25rem] w-[calc(100%-1.5rem)] max-w-md grid-cols-4 rounded-[1.75rem] border border-border/70 bg-card/85 shadow-[0_10px_30px_-6px_rgb(15_23_42/0.25),inset_0_1px_0_rgb(255_255_255/0.6)] backdrop-blur-xl dark:shadow-[0_10px_30px_-6px_rgb(0_0_0/0.6),inset_0_1px_0_rgb(255_255_255/0.06)]">
        {/* Nút tròn trượt: rộng 1/4 thanh, dịch theo chỉ số tab */}
        <span
          aria-hidden
          className="absolute top-0 left-0 flex h-full w-1/4 justify-center transition-transform duration-500 ease-[cubic-bezier(0.34,1.45,0.64,1)] motion-reduce:transition-none"
          style={{ transform: `translateX(${index * 100}%)` }}
        >
          <span className="mt-[-0.65rem] size-12 rounded-full bg-linear-to-br from-brand-from to-brand-to shadow-[0_8px_16px_-4px_var(--brand-gradient-from),inset_0_1px_0_rgb(255_255_255/0.35)] ring-4 ring-background" />
        </span>

        {NAV.map(({ href, label, icon: Icon }, i) => {
          const active = i === index;
          return (
            <li key={href} className="relative">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className="group flex h-full flex-col items-center justify-end gap-0.5 pb-2 text-[11px] font-medium text-muted-foreground outline-none"
              >
                <span
                  className={cn(
                    "flex size-12 items-center justify-center rounded-full transition-all duration-500 ease-[cubic-bezier(0.34,1.45,0.64,1)]",
                    active
                      ? "-translate-y-[0.95rem] text-white"
                      : "translate-y-1 group-hover:text-foreground group-focus-visible:ring-2 group-focus-visible:ring-ring group-active:scale-90",
                  )}
                >
                  <Icon className="size-[22px]" strokeWidth={active ? 2.3 : 1.9} />
                </span>
                <span className={cn("-mt-3 transition-colors duration-300", active && "font-semibold text-primary")}>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
