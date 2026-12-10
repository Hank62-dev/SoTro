"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AlarmClockIcon, ChevronRightIcon, FileWarningIcon, LockIcon, MessageCircleIcon, ReceiptTextIcon } from "lucide-react";
import { DebtNoticeCard } from "@/components/billing/debt-notice-card";
import { PaidToggleButton } from "@/components/billing/paid-toggle-button";
import { ShareImageDrawer } from "@/components/billing/share-image-drawer";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { formatMoney, formatMonth } from "@/lib/format";
import { buildDebtMessage, groupDebtsByRoom, type DebtGroup } from "@/lib/reminder";
import { shareOrCopyText } from "@/lib/share";
import type { Invoice, LandlordSettings } from "@/types";

interface Props {
  settings: LandlordSettings;
  /** Phiếu chưa thu của các tháng trước. */
  overdue: Invoice[];
  onUpgrade: () => void;
  onShowReceipt: (invoice: Invoice) => void;
}

/** Nhắc nợ (Pro): gom phiếu chưa thu của các tháng trước theo phòng, gửi tin nhắc kèm số tài khoản. */
export function DebtCard({ settings, overdue, onUpgrade, onShowReceipt }: Props) {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<DebtGroup | null>(null);
  if (overdue.length === 0 && !notice) return null;

  const groups = groupDebtsByRoom(overdue);
  const total = groups.reduce((s, g) => s + g.total, 0);

  async function remind(message: string) {
    const r = await shareOrCopyText(message);
    if (r === "copied") toast.success("Đã chép tin nhắn — dán vào Zalo để gửi khách");
  }

  return (
    <>
      {overdue.length > 0 && (
      <button
        type="button"
        onClick={() => (settings.isPro ? setOpen(true) : onUpgrade())}
        className="flex items-center gap-3 rounded-2xl border border-status-unpaid/40 bg-status-unpaid/10 p-3 text-left"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-status-unpaid/15 text-status-unpaid">
          <AlarmClockIcon className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">
            Nợ cũ: {groups.length} phòng · <span className="tabular-nums">{formatMoney(total)}</span>
          </span>
          <span className="block text-xs text-muted-foreground">
            {settings.isPro ? "Chưa thu từ các tháng trước — chạm để nhắc khách" : "Nâng cấp Pro để xem chi tiết và nhắc nợ"}
          </span>
        </span>
        {settings.isPro ? <ChevronRightIcon className="size-5 text-muted-foreground" /> : <LockIcon className="size-4 text-muted-foreground" />}
      </button>
      )}

      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent className="data-[vaul-drawer-direction=bottom]:max-h-[94dvh]">
          <DrawerHeader className="text-left">
            <DrawerTitle>Nhắc nợ</DrawerTitle>
            <DrawerDescription>
              {groups.length} phòng còn nợ tổng {formatMoney(total)}. Tin nhắc đã kèm số tài khoản và nội dung chuyển khoản.
            </DrawerDescription>
          </DrawerHeader>
          <div className="pb-safe flex flex-col gap-3 overflow-y-auto px-4 pb-6">
            {groups.map((g) => (
              <div key={g.roomId} className="rounded-xl border p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-semibold">
                      {g.roomCode} · {g.tenantName}
                    </div>
                    <div className="text-xs text-muted-foreground">{g.invoices.length} tháng chưa thu</div>
                  </div>
                  <div className="font-bold text-status-unpaid tabular-nums">{formatMoney(g.total)}</div>
                </div>

                <ul className="mt-2 divide-y text-sm">
                  {g.invoices.map((inv) => (
                    <li key={inv.id} className="flex items-center justify-between gap-2 py-1.5">
                      <span>
                        Tháng {formatMonth(inv.billingMonth)} · <span className="tabular-nums">{formatMoney(inv.totalAmount)}</span>
                      </span>
                      <span className="flex items-center gap-1">
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`Xem phiếu tháng ${formatMonth(inv.billingMonth)}`}
                          onClick={() => {
                            setOpen(false);
                            onShowReceipt(inv);
                          }}
                        >
                          <ReceiptTextIcon />
                        </Button>
                        <PaidToggleButton invoice={inv} size="sm" variant="outline" compact />
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-2 grid grid-cols-[1fr_auto] gap-2">
                  <Button
                    onClick={() => {
                      setOpen(false);
                      setNotice(g);
                    }}
                  >
                    <FileWarningIcon data-icon="inline-start" /> Gửi phiếu nhắc nợ
                  </Button>
                  <Button variant="secondary" size="icon" aria-label="Chỉ gửi tin nhắn" onClick={() => remind(buildDebtMessage(settings, g))}>
                    <MessageCircleIcon />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </DrawerContent>
      </Drawer>

      {notice && (
        <ShareImageDrawer
          open
          onOpenChange={(o) => {
            if (o) return;
            setNotice(null);
            setOpen(true); // quay lại danh sách nợ
          }}
          title={`Phiếu nhắc nợ ${notice.roomCode}`}
          description={`${notice.invoices.length} tháng · ${formatMoney(notice.total)}. Gửi ảnh này cho khách qua Zalo/Messenger.`}
          deps={[notice, settings]}
          fileName={`nhac-no-${notice.roomCode}`}
          shareText={buildDebtMessage(settings, notice)}
          sendLabel="Gửi phiếu nhắc nợ"
        >
          {(ref) => <DebtNoticeCard ref={ref} group={notice} settings={settings} />}
        </ShareImageDrawer>
      )}
    </>
  );
}
