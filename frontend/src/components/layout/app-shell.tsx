"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { DatabaseBackupIcon, HouseIcon, SettingsIcon, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { ROUTES } from "@/config/constants";
import { Logo } from "@/components/layout/logo";

const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: ROUTES.home, label: "Phòng", icon: HouseIcon },
  { href: ROUTES.settings, label: "Cài đặt", icon: SettingsIcon },
  { href: ROUTES.backup, label: "Sao lưu", icon: DatabaseBackupIcon },
];

/** Khung mobile-first: header dính trên, nội dung giữa, thanh điều hướng dưới (vùng ngón cái). */
export function AppShell({ title, action, children }: { title: ReactNode; action?: ReactNode; children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 flex-col">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b bg-background/90 px-4 backdrop-blur">
        <div className="flex min-w-0 items-center gap-2">
          <Link href={ROUTES.home} aria-label="Về trang phòng" className="shrink-0">
            <Logo size={30} />
          </Link>
          {typeof title === "string" ? <h1 className="truncate text-lg font-bold">{title}</h1> : title}
        </div>
        {action}
      </header>

      <main className="flex-1 px-4 pt-4 pb-28">{children}</main>

      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t bg-card">
        <ul className="mx-auto grid max-w-lg grid-cols-3">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground transition-colors",
                    active && "font-semibold text-primary",
                  )}
                >
                  <span className={cn("flex h-8 w-14 items-center justify-center rounded-full transition-colors", active && "bg-primary/12")}>
                    <Icon className="size-6" strokeWidth={active ? 2.4 : 2} />
                  </span>
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
