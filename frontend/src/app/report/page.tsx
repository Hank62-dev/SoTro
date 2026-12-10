"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon, CrownIcon, DropletIcon, LockIcon, ZapIcon } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { UpgradeDialog } from "@/components/licensing/upgrade-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/config/constants";
import { useActiveHouse, useInvoicesBetween } from "@/hooks/use-app-data";
import { formatMoney, formatNumber } from "@/lib/format";
import { buildYearReport } from "@/lib/report";

/** Báo cáo doanh thu theo năm của nhà đang xem (Pro). */
export default function ReportPage() {
  const settings = useActiveHouse();
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const invoices = useInvoicesBetween(settings?.id, `${year}-01`, `${year}-12`);
  const report = useMemo(() => (invoices ? buildYearReport(invoices, year) : null), [invoices, year]);
  const maxMonth = Math.max(1, ...(report?.months.map((m) => m.expected) ?? []));

  return (
    <AppShell title="Báo cáo năm">
      {settings === undefined || (settings && !report) ? (
        <div className="space-y-3">
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      ) : !settings ? (
        <Empty className="mt-8 border">
          <EmptyHeader>
            <EmptyTitle>Chưa có nhà trọ</EmptyTitle>
            <EmptyDescription>Tạo nhà trọ và chốt số vài tháng để xem báo cáo.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild className="w-full">
              <Link href={ROUTES.settings}>Bắt đầu cài đặt</Link>
            </Button>
          </EmptyContent>
        </Empty>
      ) : !settings.isPro ? (
        <Empty className="mt-8 border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <LockIcon />
            </EmptyMedia>
            <EmptyTitle>Báo cáo doanh thu theo năm</EmptyTitle>
            <EmptyDescription>Xem tổng thu, tiền còn nợ, doanh thu từng tháng và từng phòng. Có ở bản Pro.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button className="w-full" onClick={() => setUpgradeOpen(true)}>
              <CrownIcon data-icon="inline-start" /> Nâng cấp Pro
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        report && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between rounded-2xl border bg-card p-1 shadow-sm">
              <Button variant="ghost" size="icon" aria-label="Năm trước" onClick={() => setYear((y) => y - 1)}>
                <ChevronLeftIcon className="size-5" />
              </Button>
              <div className="text-center">
                <div className="text-lg font-bold">Năm {year}</div>
                <div className="text-xs text-muted-foreground">{settings.houseName}</div>
              </div>
              <Button variant="ghost" size="icon" aria-label="Năm sau" onClick={() => setYear((y) => y + 1)}>
                <ChevronRightIcon className="size-5" />
              </Button>
            </div>

            <div className="rounded-2xl bg-linear-to-br from-brand-from to-brand-to p-4 text-white shadow-lg shadow-primary/25">
              <div className="text-sm text-white/80">Đã thu cả năm</div>
              <div className="text-3xl font-bold tabular-nums">{formatMoney(report.collected)}</div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-xl bg-white/15 p-2">
                  <div className="text-white/80">Tổng phải thu</div>
                  <div className="font-semibold tabular-nums">{formatMoney(report.expected)}</div>
                </div>
                <div className="rounded-xl bg-white/15 p-2">
                  <div className="text-white/80">Còn nợ</div>
                  <div className="font-semibold tabular-nums">{formatMoney(report.debt)}</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center gap-2 rounded-xl border bg-card p-3">
                <ZapIcon className="size-5 text-status-unpaid" />
                <div>
                  <div className="text-xs text-muted-foreground">Điện đã dùng</div>
                  <div className="font-semibold tabular-nums">{formatNumber(report.elecUsage)} kWh</div>
                </div>
              </div>
              <div className="flex items-center gap-2 rounded-xl border bg-card p-3">
                <DropletIcon className="size-5 text-primary" />
                <div>
                  <div className="text-xs text-muted-foreground">Nước đã dùng</div>
                  <div className="font-semibold tabular-nums">{formatNumber(report.waterUsage)} m³</div>
                </div>
              </div>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Theo tháng</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-2.5">
                {report.months.map((m) => (
                  <div key={m.month} className="grid grid-cols-[3.25rem_1fr_auto] items-center gap-2 text-sm">
                    <span className="text-muted-foreground">T{Number(m.month.slice(5))}</span>
                    {/* Vạch nhạt = phải thu, vạch đậm = đã thu */}
                    <div className="relative h-3 overflow-hidden rounded-full bg-muted">
                      <div className="absolute inset-y-0 left-0 rounded-full bg-primary/25" style={{ width: `${(m.expected / maxMonth) * 100}%` }} />
                      <div className="absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: `${(m.collected / maxMonth) * 100}%` }} />
                    </div>
                    <span className="min-w-24 text-right font-medium tabular-nums">{m.invoiceCount ? formatMoney(m.collected) : "—"}</span>
                  </div>
                ))}
                <div className="mt-1 flex items-center gap-4 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-primary" /> Đã thu</span>
                  <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-primary/25" /> Phải thu</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Theo phòng</CardTitle>
              </CardHeader>
              <CardContent>
                {report.rooms.length === 0 ? (
                  <p className="py-4 text-center text-sm text-muted-foreground">Chưa có phiếu thu nào trong năm {year}</p>
                ) : (
                  <ul className="divide-y text-sm">
                    {report.rooms.map((r) => (
                      <li key={r.roomId} className="flex items-center justify-between gap-2 py-2">
                        <div className="min-w-0">
                          <div className="truncate font-medium">{r.roomCode} · {r.tenantName}</div>
                          {r.debt > 0 && <div className="text-xs text-status-unpaid">Còn nợ {formatMoney(r.debt)}</div>}
                        </div>
                        <div className="font-semibold tabular-nums">{formatMoney(r.collected)}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        )
      )}
      <UpgradeDialog open={upgradeOpen} onOpenChange={setUpgradeOpen} />
    </AppShell>
  );
}
