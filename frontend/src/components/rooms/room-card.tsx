import { ChevronRightIcon, ZapIcon, DropletIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ROOM_BILL_STATE_META, type RoomBillState } from "@/config/constants";
import { cn } from "@/lib/utils";
import { formatMoney, formatNumber } from "@/lib/format";
import type { Invoice, Room } from "@/types";

interface Props {
  room: Room;
  invoice?: Invoice;
  state: RoomBillState;
  onClick: () => void;
}

export function RoomCard({ room, invoice, state, onClick }: Props) {
  const meta = ROOM_BILL_STATE_META[state];
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-20 w-full items-center gap-3 rounded-2xl border bg-card p-4 text-left shadow-sm transition-all active:scale-[0.99] active:bg-muted"
    >
      <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-brand-from to-brand-to text-sm font-bold text-white shadow-sm shadow-primary/30">
        {room.roomCode}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate font-semibold">{room.tenantName}</div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          {invoice ? (
            <span className="font-semibold text-foreground tabular-nums">{formatMoney(invoice.totalAmount)}</span>
          ) : (
            <>
              <span className="inline-flex items-center gap-1"><ZapIcon className="size-3.5" />{formatNumber(room.lastElecIndex)}</span>
              <span className="inline-flex items-center gap-1"><DropletIcon className="size-3.5" />{formatNumber(room.lastWaterIndex)}</span>
            </>
          )}
        </div>
      </div>
      <Badge className={cn("h-6 px-2.5", meta.className)}>{meta.label}</Badge>
      <ChevronRightIcon className="size-5 shrink-0 text-muted-foreground" />
    </button>
  );
}
