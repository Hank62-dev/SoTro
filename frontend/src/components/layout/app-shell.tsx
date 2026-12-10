"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ROUTES } from "@/config/constants";
import { Logo } from "@/components/layout/logo";

/** Khung mobile-first: header dính trên, nội dung giữa (thanh điều hướng dưới nằm ở layout — BottomNav). */
export function AppShell({ title, action, children }: { title: ReactNode; action?: ReactNode; children: ReactNode }) {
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

      <main className="flex-1 px-4 pt-4 pb-32">{children}</main>
    </div>
  );
}
