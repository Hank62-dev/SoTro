"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BadgeCheckIcon, BuildingIcon, CloudDownloadIcon, CrownIcon, HardDriveDownloadIcon, KeyRoundIcon, LockIcon, PlusIcon, SendIcon } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { BatchSendDrawer } from "@/components/billing/batch-send-drawer";
import { DebtCard } from "@/components/billing/debt-card";
import { MonthSwitcher } from "@/components/billing/month-switcher";
import { ReceiptDrawer } from "@/components/billing/receipt-drawer";
import { HouseForm } from "@/components/houses/house-form";
import { HouseSwitcher } from "@/components/houses/house-switcher";
import { AppShell } from "@/components/layout/app-shell";
import { RestoreKeyDialog } from "@/components/licensing/restore-key-dialog";
import { UpgradeDialog } from "@/components/licensing/upgrade-dialog";
import { RoomCard } from "@/components/rooms/room-card";
import { RoomDrawer } from "@/components/rooms/room-drawer";
import { RoomForm } from "@/components/rooms/room-form";
import { SyncSetupDialog } from "@/components/sync/sync-setup-dialog";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ROOM_BILL_STATE, ROOM_BILL_STATE_META, ROUTES, type RoomBillState } from "@/config/constants";
import { env } from "@/config/env";
import { useActiveHouse, useDeviceSettings, useHouses, useInvoicesOfMonth, useOverdueInvoices, useRooms, useTotalRoomCount } from "@/hooks/use-app-data";
import { currentBillingMonth, formatMoney } from "@/lib/format";
import type { Invoice } from "@/types";

type Filter = "ALL" | RoomBillState;

export default function DashboardPage() {
  const settings = useActiveHouse();
  const device = useDeviceSettings();
  const houses = useHouses();
  const rooms = useRooms(settings?.id);
  const totalRooms = useTotalRoomCount();
  const [month, setMonth] = useState(currentBillingMonth);
  const invoices = useInvoicesOfMonth(settings?.id, month);
  // Nợ cũ tính theo tháng hiện tại thực tế, không theo tháng đang xem
  const overdue = useOverdueInvoices(settings?.id, currentBillingMonth());

  const [filter, setFilter] = useState<Filter>("ALL");
  const [openRoomId, setOpenRoomId] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Invoice | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [keyOpen, setKeyOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [addHouseOpen, setAddHouseOpen] = useState(false);
  const [batchOpen, setBatchOpen] = useState(false);

  const invoiceByRoom = useMemo(() => new Map((invoices ?? []).map((i) => [i.roomId, i])), [invoices]);
  const rows = useMemo(
    () =>
      (rooms ?? []).map((room) => {
        const invoice = invoiceByRoom.get(room.id);
        const state: RoomBillState = invoice ? invoice.status : ROOM_BILL_STATE.PENDING;
        return { room, invoice, state };
      }),
    [rooms, invoiceByRoom],
  );

  const loading = settings === undefined || device === undefined || rooms === undefined || invoices === undefined;
  const isPro = !!device?.isPro;
  // Bản Free: giới hạn tính trên tổng số phòng / số nhà
  const atLimit = !isPro && (totalRooms ?? 0) >= env.freeRoomLimit;
  const houseLocked = !isPro && (houses?.length ?? 0) >= env.freeHouseLimit;
  const openRow = rows.find((r) => r.room.id === openRoomId);
  // Luôn lấy bản mới nhất từ IndexedDB để phiếu phản ánh trạng thái vừa cập nhật.
  const liveReceipt = receipt ? (invoices?.find((i) => i.id === receipt.id) ?? overdue?.find((i) => i.id === receipt.id) ?? receipt) : null;

  const counts = rows.reduce(
    (acc, r) => ({ ...acc, [r.state]: acc[r.state] + 1 }),
    { PENDING: 0, UNPAID: 0, PAID: 0 } as Record<RoomBillState, number>,
  );
  const expected = (invoices ?? []).reduce((s, i) => s + i.totalAmount, 0);
  const collected = (invoices ?? []).filter((i) => i.status === ROOM_BILL_STATE.PAID).reduce((s, i) => s + i.totalAmount, 0);
  const visible = filter === "ALL" ? rows : rows.filter((r) => r.state === filter);
  const unpaidOfMonth = (invoices ?? []).filter((i) => i.status === ROOM_BILL_STATE.UNPAID);

  function onAddRoom() {
    if (atLimit) setUpgradeOpen(true);
    else setAddOpen(true);
  }

  function onAddHouse() {
    if (houseLocked) setUpgradeOpen(true);
    else setAddHouseOpen(true);
  }

  const header = (
    <Button size="sm" className="h-10 px-3" onClick={onAddRoom} disabled={!settings}>
      <PlusIcon data-icon="inline-start" /> Thêm phòng
    </Button>
  );

  return (
    <AppShell
      title={settings ? <HouseSwitcher active={settings} locked={houseLocked} onAddHouse={onAddHouse} /> : env.appName}
      action={header}
    >
      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      ) : !settings ? (
        <Empty className="mt-8 border">
          <EmptyHeader>
            <EmptyMedia><Logo size={72} /></EmptyMedia>
            <EmptyTitle>Chào mừng đến {env.appName}!</EmptyTitle>
            <EmptyDescription>Bước 1: nhập tên nhà trọ, tài khoản ngân hàng và giá điện nước. Chỉ mất 1 phút.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="gap-3">
            {isPro && (
              <div className="flex w-full items-center gap-2 rounded-lg border border-status-paid/30 bg-status-paid/10 px-3 py-2 text-left text-sm">
                <BadgeCheckIcon className="size-5 shrink-0 text-status-paid" />
                <span>
                  Máy này đã kích hoạt Pro <span className="font-mono font-semibold">{device?.licenseKey}</span>
                </span>
              </div>
            )}
            <Button asChild size="lg" className="w-full">
              <Link href={ROUTES.settings}>Bắt đầu cài đặt</Link>
            </Button>
            <div className="w-full pt-2 text-sm text-muted-foreground">Đã dùng {env.appName} trên máy khác?</div>
            {isPro && (
              <Button variant="outline" className="w-full" onClick={() => setSyncOpen(true)}>
                <CloudDownloadIcon data-icon="inline-start" /> Đồng bộ dữ liệu từ máy khác
              </Button>
            )}
            <Button asChild variant="outline" className="w-full">
              <Link href={ROUTES.backup}>
                <HardDriveDownloadIcon data-icon="inline-start" /> Khôi phục dữ liệu từ file sao lưu
              </Link>
            </Button>
            {!isPro && (
              <Button variant="outline" className="w-full" onClick={() => setKeyOpen(true)}>
                <KeyRoundIcon data-icon="inline-start" /> Tôi đã có mã kích hoạt Pro
              </Button>
            )}
          </EmptyContent>
        </Empty>
      ) : rows.length === 0 ? (
        <Empty className="mt-8 border">
          <EmptyHeader>
            <EmptyMedia variant="icon"><BuildingIcon /></EmptyMedia>
            <EmptyTitle>Chưa có phòng nào</EmptyTitle>
            <EmptyDescription>Thêm phòng kèm chỉ số điện nước hiện tại để bắt đầu tính tiền.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button size="lg" className="w-full" onClick={onAddRoom}>
              <PlusIcon data-icon="inline-start" /> Thêm phòng đầu tiên
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="flex flex-col gap-4">
          <MonthSwitcher value={month} onChange={setMonth} />

          <div className="rounded-2xl bg-linear-to-br from-brand-from to-brand-to p-4 text-white shadow-lg shadow-primary/25">
            <div className="flex items-end justify-between">
              <div>
                <div className="text-sm text-white/80">Đã thu tháng này</div>
                <div className="text-3xl font-bold tabular-nums">{formatMoney(collected)}</div>
              </div>
              <div className="text-right text-sm text-white/80">
                Cần thu
                <div className="font-semibold text-white tabular-nums">{formatMoney(expected)}</div>
              </div>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/25">
              <div className="h-full rounded-full bg-white transition-all" style={{ width: `${expected ? (collected / expected) * 100 : 0}%` }} />
            </div>
          </div>

          {settings && <DebtCard settings={settings} overdue={overdue ?? []} onUpgrade={() => setUpgradeOpen(true)} onShowReceipt={setReceipt} />}

          {unpaidOfMonth.length > 1 && (
            <Button variant="outline" className="h-11" onClick={() => (isPro ? setBatchOpen(true) : setUpgradeOpen(true))}>
              <SendIcon data-icon="inline-start" /> Gửi tất cả {unpaidOfMonth.length} phiếu chờ thu
              {!isPro && <LockIcon className="ml-auto size-4 text-muted-foreground" />}
            </Button>
          )}

          <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
            <TabsList className="grid h-11 w-full grid-cols-4">
              <TabsTrigger value="ALL" className="text-xs">Tất cả {rows.length}</TabsTrigger>
              {(Object.keys(ROOM_BILL_STATE) as RoomBillState[]).map((s) => (
                <TabsTrigger key={s} value={s} className="text-xs">
                  {ROOM_BILL_STATE_META[s].shortLabel} {counts[s]}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <div className="flex flex-col gap-2">
            {visible.map(({ room, invoice, state }) => (
              <RoomCard key={room.id} room={room} invoice={invoice} state={state} onClick={() => setOpenRoomId(room.id)} />
            ))}
            {visible.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Không có phòng nào ở mục này</p>}
          </div>

          {!isPro && (
            <button
              type="button"
              onClick={() => setUpgradeOpen(true)}
              className="flex items-center justify-center gap-2 rounded-xl border border-dashed p-3 text-sm text-muted-foreground"
            >
              <CrownIcon className="size-4 text-status-unpaid" />
              Bản Free: {totalRooms}/{env.freeRoomLimit} phòng · Nâng cấp Pro
            </button>
          )}
        </div>
      )}

      {settings && (
        <>
          <RoomDrawer
            key={openRoomId ?? "none"}
            room={openRow?.room ?? null}
            invoice={openRow?.invoice}
            billingMonth={month}
            settings={settings}
            onOpenChange={(o) => !o && setOpenRoomId(null)}
            onShowReceipt={setReceipt}
          />
          <ReceiptDrawer invoice={liveReceipt} settings={settings} onOpenChange={(o) => !o && setReceipt(null)} />
          <BatchSendDrawer open={batchOpen} onOpenChange={setBatchOpen} invoices={unpaidOfMonth} settings={settings} billingMonth={month} />
          <Drawer open={addOpen} onOpenChange={setAddOpen} repositionInputs={false}>
            <DrawerContent className="data-[vaul-drawer-direction=bottom]:max-h-[94dvh]">
              <DrawerHeader className="text-left">
                <DrawerTitle>Thêm phòng</DrawerTitle>
                <DrawerDescription>Nhập chỉ số đồng hồ hiện tại làm mốc tính tháng đầu.</DrawerDescription>
              </DrawerHeader>
              <div className="pb-safe overflow-y-auto px-4 pb-6">
                <RoomForm settings={settings} onDone={() => setAddOpen(false)} />
              </div>
            </DrawerContent>
          </Drawer>
        </>
      )}
      <UpgradeDialog open={upgradeOpen} onOpenChange={setUpgradeOpen} />
      <RestoreKeyDialog open={keyOpen} onOpenChange={setKeyOpen} onActivated={() => undefined} />
      <SyncSetupDialog open={syncOpen} onOpenChange={setSyncOpen} />
      <Drawer open={addHouseOpen} onOpenChange={setAddHouseOpen} repositionInputs={false}>
        <DrawerContent className="data-[vaul-drawer-direction=bottom]:max-h-[94dvh]">
          <DrawerHeader className="text-left">
            <DrawerTitle>Thêm nhà trọ</DrawerTitle>
            <DrawerDescription>Mỗi nhà có tài khoản nhận tiền và đơn giá riêng.</DrawerDescription>
          </DrawerHeader>
          <div className="pb-safe overflow-y-auto px-4 pb-6">
            <HouseForm house={null} isPro={isPro} submitLabel="Tạo nhà trọ" onSaved={() => setAddHouseOpen(false)} />
          </div>
        </DrawerContent>
      </Drawer>
    </AppShell>
  );
}
