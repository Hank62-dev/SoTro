"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CircleCheckIcon, PencilIcon, SendIcon, Trash2Icon, UserRoundPenIcon } from "lucide-react";
import { MeterForm } from "@/components/billing/meter-form";
import { RoomForm } from "@/components/rooms/room-form";
import { ConfirmButton } from "@/components/common/confirm-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { INVOICE_STATUS, ROOM_BILL_STATE_META } from "@/config/constants";
import { cn } from "@/lib/utils";
import { formatDateTime, formatMoney, formatMonth } from "@/lib/format";
import { deleteInvoice, deleteRoom, setInvoicePaid } from "@/lib/repo";
import type { Invoice, LandlordSettings, Room } from "@/types";

type Mode = "auto" | "meter" | "edit-room";

interface Props {
  room: Room | null;
  invoice?: Invoice;
  billingMonth: string;
  settings: LandlordSettings;
  onOpenChange: (open: boolean) => void;
  onShowReceipt: (invoice: Invoice) => void;
}

/**
 * Chạm vào phòng:
 *  - Chưa chốt số → mở ngay form nhập 2 chỉ số (quy tắc 3 chạm).
 *  - Đã có phiếu → tóm tắt + hành động nhanh (gửi lại, xác nhận đã thu, sửa).
 */
export function RoomDrawer({ room, invoice, billingMonth, settings, onOpenChange, onShowReceipt }: Props) {
  const [mode, setMode] = useState<Mode>("auto");

  function close() {
    onOpenChange(false);
    setMode("auto");
  }

  if (!room) return null;
  const effective: Mode = mode === "auto" ? (invoice ? "auto" : "meter") : mode;

  const title =
    effective === "edit-room" ? `Sửa phòng ${room.roomCode}` : `${room.roomCode} · ${room.tenantName}`;
  const description =
    effective === "edit-room" ? "Thông tin phòng & khách thuê" : `Kỳ thanh toán tháng ${formatMonth(billingMonth)}`;

  return (
    <Drawer open={!!room} onOpenChange={(o) => (o ? onOpenChange(o) : close())} repositionInputs={false}>
      <DrawerContent className="data-[vaul-drawer-direction=bottom]:max-h-[94dvh]">
        <DrawerHeader className="text-left">
          <DrawerTitle className="text-lg">{title}</DrawerTitle>
          <DrawerDescription>{description}</DrawerDescription>
        </DrawerHeader>

        <div className="pb-safe overflow-y-auto px-4 pb-6">
          {effective === "meter" && (
            <MeterForm
              room={room}
              billingMonth={billingMonth}
              settings={settings}
              existing={invoice}
              onSaved={(inv) => {
                close();
                onShowReceipt(inv);
              }}
            />
          )}

          {effective === "edit-room" && (
            <div className="flex flex-col gap-4">
              <RoomForm room={room} settings={settings} onDone={close} />
              <ConfirmButton
                variant="ghost"
                className="text-destructive"
                title={`Xoá phòng ${room.roomCode}?`}
                description="Toàn bộ lịch sử phiếu thu của phòng này cũng sẽ bị xoá. Không thể hoàn tác."
                confirmLabel="Xoá phòng"
                onConfirm={async () => {
                  await deleteRoom(room.id);
                  toast.success(`Đã xoá phòng ${room.roomCode}`);
                  close();
                }}
              >
                <Trash2Icon data-icon="inline-start" />
                Xoá phòng
              </ConfirmButton>
            </div>
          )}

          {effective === "auto" && invoice && (
            <InvoiceSummary
              invoice={invoice}
              onSend={() => {
                close();
                onShowReceipt(invoice);
              }}
              onEditMeter={() => setMode("meter")}
              onEditRoom={() => setMode("edit-room")}
              onTogglePaid={async () => {
                const paid = invoice.status !== INVOICE_STATUS.PAID;
                await setInvoicePaid(invoice.id, paid);
                toast.success(paid ? `Đã thu ${formatMoney(invoice.totalAmount)}` : "Đã chuyển về chờ thanh toán");
                close();
              }}
              onDelete={async () => {
                await deleteInvoice(invoice);
                toast.success("Đã xoá phiếu thu");
                close();
              }}
            />
          )}

          {effective === "meter" && (
            <Button variant="ghost" className="mt-2 w-full text-muted-foreground" onClick={() => setMode("edit-room")}>
              <UserRoundPenIcon data-icon="inline-start" />
              Sửa thông tin phòng
            </Button>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}

function InvoiceSummary(props: {
  invoice: Invoice;
  onSend: () => void;
  onEditMeter: () => void;
  onEditRoom: () => void;
  onTogglePaid: () => void;
  onDelete: () => void;
}) {
  const { invoice } = props;
  const paid = invoice.status === INVOICE_STATUS.PAID;
  const meta = ROOM_BILL_STATE_META[invoice.status];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between rounded-xl bg-muted/60 p-4">
        <div>
          <div className="text-sm text-muted-foreground">Tổng tiền</div>
          <div className="text-2xl font-bold tabular-nums">{formatMoney(invoice.totalAmount)}</div>
          {paid && invoice.paidAt && <div className="mt-1 text-xs text-muted-foreground">Thu lúc {formatDateTime(invoice.paidAt)}</div>}
        </div>
        <Badge className={cn("h-7 px-3", meta.className)}>{meta.label}</Badge>
      </div>

      {!paid && (
        <Button size="lg" onClick={props.onTogglePaid}>
          <CircleCheckIcon data-icon="inline-start" />
          Xác nhận đã thu tiền
        </Button>
      )}
      <Button size={paid ? "lg" : "default"} variant={paid ? "default" : "outline"} onClick={props.onSend}>
        <SendIcon data-icon="inline-start" />
        {paid ? "Xem / gửi lại phiếu" : "Gửi lại phiếu"}
      </Button>

      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={props.onEditMeter}>
          <PencilIcon data-icon="inline-start" />
          Sửa chỉ số
        </Button>
        <Button variant="outline" onClick={props.onEditRoom}>
          <UserRoundPenIcon data-icon="inline-start" />
          Sửa phòng
        </Button>
      </div>

      {paid ? (
        <Button variant="ghost" className="text-muted-foreground" onClick={props.onTogglePaid}>
          Đánh dấu chưa thu
        </Button>
      ) : (
        <ConfirmButton
          variant="ghost"
          className="text-destructive"
          title="Xoá phiếu thu tháng này?"
          description="Chỉ số điện nước của phòng sẽ quay về số cũ để chốt lại."
          confirmLabel="Xoá phiếu"
          onConfirm={props.onDelete}
        >
          <Trash2Icon data-icon="inline-start" />
          Xoá phiếu tháng này
        </ConfirmButton>
      )}
    </div>
  );
}
