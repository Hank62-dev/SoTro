"use client";

import { Controller, useFieldArray, useForm, useWatch, type Control } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { MinusIcon, PlusIcon, ReceiptTextIcon, Trash2Icon } from "lucide-react";
import { NumberField, TextField } from "@/components/common/form-fields";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import { calculateBill, extraItemsOf, sumExtras } from "@/lib/billing";
import { formatMoney, formatNumber } from "@/lib/format";
import { upsertInvoice } from "@/lib/repo";
import { cn } from "@/lib/utils";
import type { Invoice, LandlordSettings, Room } from "@/types";

interface Props {
  room: Room;
  billingMonth: string;
  settings: LandlordSettings;
  existing?: Invoice;
  onSaved: (invoice: Invoice) => void;
}

const required = (msg: string) => z.number({ error: msg }).int().nonnegative();

const EXTRA_KIND = { ADD: "add", DEDUCT: "deduct" } as const;
type ExtraKind = (typeof EXTRA_KIND)[keyof typeof EXTRA_KIND];
const DEFAULT_EXTRA_LABEL: Record<ExtraKind, string> = { add: "Khoản thu thêm", deduct: "Giảm trừ" };

const extraSchema = z.object({
  id: z.string(),
  kind: z.enum([EXTRA_KIND.ADD, EXTRA_KIND.DEDUCT]),
  label: z.string().trim().max(40, "Tối đa 40 ký tự"),
  amount: z.number({ error: "Nhập số tiền" }).int().positive("Số tiền phải lớn hơn 0"),
});
type ExtraValue = z.infer<typeof extraSchema>;
type MeterValues = { currElec: number; currWater: number; extras: ExtraValue[] };

/** Số tiền trên form luôn dương; dấu nằm ở `kind`. Lưu xuống: thu thêm = dương, giảm trừ = âm. */
const signed = (e: Pick<ExtraValue, "kind" | "amount">) => (e.kind === EXTRA_KIND.DEDUCT ? -1 : 1) * (e.amount ?? 0);

export function MeterForm({ room, billingMonth, settings, existing, onSaved }: Props) {
  // Hoá đơn đã có → giữ chỉ số cũ & đơn giá đã chốt; hoá đơn mới → lấy chỉ số cuối của phòng & đơn giá hiện tại.
  const prevElec = existing?.prevElec ?? room.lastElecIndex;
  const prevWater = existing?.prevWater ?? room.lastWaterIndex;
  const elecPrice = existing?.elecPrice ?? settings.defaultElecPrice;
  const waterPrice = existing?.waterPrice ?? settings.defaultWaterPrice;

  const schema = z.object({
    currElec: required("Nhập chỉ số điện mới").min(prevElec, `Phải ≥ chỉ số cũ (${formatNumber(prevElec)})`),
    currWater: required("Nhập chỉ số nước mới").min(prevWater, `Phải ≥ chỉ số cũ (${formatNumber(prevWater)})`),
    extras: z.array(extraSchema),
  });
  type Values = z.infer<typeof schema> & MeterValues;

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      currElec: existing?.currElec,
      currWater: existing?.currWater,
      extras: (existing ? extraItemsOf(existing) : []).map((x) => ({
        id: x.id,
        kind: x.amount < 0 ? EXTRA_KIND.DEDUCT : EXTRA_KIND.ADD,
        label: x.label,
        amount: Math.abs(x.amount),
      })),
    },
  });
  const extrasArray = useFieldArray({ control: form.control, name: "extras", keyName: "key" });

  const [currElec, currWater, extras] = useWatch({ control: form.control, name: ["currElec", "currWater", "extras"] });
  const extraFee = sumExtras((extras ?? []).map((e) => ({ amount: signed(e) })));
  const preview = calculateBill({
    prevElec,
    currElec: currElec ?? prevElec,
    elecPrice,
    prevWater,
    currWater: currWater ?? prevWater,
    waterPrice,
    baseRent: room.baseRent,
    serviceFee: room.serviceFee,
    extraFee,
  });

  async function onSubmit(v: Values) {
    try {
      const extraItems = v.extras.map((e) => ({ id: e.id, label: e.label || DEFAULT_EXTRA_LABEL[e.kind], amount: signed(e) }));
      onSaved(await upsertInvoice(room, billingMonth, { currElec: v.currElec, currWater: v.currWater, extraItems }));
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-5">
      <FieldGroup className="grid grid-cols-2 gap-3">
        <NumberField
          control={form.control}
          name="currElec"
          label="Số điện mới"
          unit="kWh"
          autoFocus
          description={`Cũ: ${formatNumber(prevElec)}`}
        />
        <NumberField
          control={form.control}
          name="currWater"
          label="Số nước mới"
          unit="m³"
          description={`Cũ: ${formatNumber(prevWater)}`}
        />
      </FieldGroup>

      <div className="flex flex-col gap-2">
        {extrasArray.fields.map((f, i) => (
          <ExtraItemRow key={f.key} control={form.control} index={i} onRemove={() => extrasArray.remove(i)} />
        ))}
        <Button
          type="button"
          variant="outline"
          className="border-dashed text-muted-foreground"
          onClick={() => extrasArray.append({ id: crypto.randomUUID(), kind: EXTRA_KIND.ADD, label: "", amount: null as unknown as number })}
        >
          <PlusIcon data-icon="inline-start" /> Thêm khoản thu thêm / giảm trừ
        </Button>
      </div>

      <div className="space-y-1.5 rounded-xl bg-muted/60 p-4 text-sm">
        <Line label="Tiền phòng" value={room.baseRent} />
        <Line label={`Điện ${formatNumber(preview.elecUsage)} kWh × ${formatNumber(elecPrice)}`} value={preview.elecAmount} />
        <Line label={`Nước ${formatNumber(preview.waterUsage)} m³ × ${formatNumber(waterPrice)}`} value={preview.waterAmount} />
        {room.serviceFee > 0 && <Line label="Dịch vụ" value={room.serviceFee} />}
        {(extras ?? []).map(
          (e) => !!e.amount && <Line key={e.id} label={e.label || DEFAULT_EXTRA_LABEL[e.kind]} value={signed(e)} signed />,
        )}
        <Separator className="my-2" />
        <div className="flex items-center justify-between">
          <span className="font-semibold">Tổng cộng</span>
          <span className={cn("text-xl font-bold tabular-nums", preview.total < 0 ? "text-destructive" : "text-primary")}>
            {formatMoney(preview.total)}
          </span>
        </div>
        {preview.total < 0 && <p className="text-right text-destructive">Tổng tiền không được âm</p>}
      </div>

      <Button type="submit" size="lg" disabled={form.formState.isSubmitting || preview.total < 0}>
        <ReceiptTextIcon data-icon="inline-start" />
        {existing ? "Lưu & xem phiếu" : "Chốt số & tạo phiếu"}
      </Button>
    </form>
  );
}

function Line({ label, value, signed }: { label: string; value: number; signed?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="truncate text-muted-foreground">{label}</span>
      <span className={cn("shrink-0 font-medium tabular-nums", signed && value < 0 && "text-status-paid")}>
        {signed ? `${value < 0 ? "−" : "+"}${formatMoney(Math.abs(value))}` : formatMoney(value)}
      </span>
    </div>
  );
}

const KIND_OPTIONS: { value: ExtraKind; label: string; icon: typeof PlusIcon; active: string }[] = [
  { value: EXTRA_KIND.ADD, label: "Thu thêm", icon: PlusIcon, active: "text-status-unpaid" },
  { value: EXTRA_KIND.DEDUCT, label: "Giảm trừ", icon: MinusIcon, active: "text-status-paid" },
];

/** Một khoản: chọn thu thêm (+) hay giảm trừ (−), nội dung và số tiền. */
function ExtraItemRow({ control, index, onRemove }: { control: Control<MeterValues>; index: number; onRemove: () => void }) {
  const kind = useWatch({ control, name: `extras.${index}.kind` });

  return (
    <div className="flex flex-col gap-3 rounded-xl border p-3">
      <div className="flex items-center gap-2">
        <Controller
          control={control}
          name={`extras.${index}.kind`}
          render={({ field }) => (
            <div role="radiogroup" aria-label="Loại khoản" className="grid flex-1 grid-cols-2 gap-1 rounded-lg bg-muted p-1">
              {KIND_OPTIONS.map(({ value, label, icon: Icon, active }) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={field.value === value}
                  onClick={() => field.onChange(value)}
                  className={cn(
                    "flex h-10 items-center justify-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground transition-colors",
                    field.value === value && cn("bg-background font-semibold shadow-sm", active),
                  )}
                >
                  <Icon className="size-4" /> {label}
                </button>
              ))}
            </div>
          )}
        />
        <Button type="button" variant="ghost" size="icon" aria-label="Xoá khoản này" onClick={onRemove} className="text-muted-foreground">
          <Trash2Icon />
        </Button>
      </div>
      <FieldGroup className="grid grid-cols-[3fr_2fr] gap-2">
        <TextField
          control={control}
          name={`extras.${index}.label`}
          label="Nội dung"
          placeholder={kind === EXTRA_KIND.DEDUCT ? "VD: Mất nước 3 ngày" : "VD: Sửa vòi nước"}
          autoComplete="off"
        />
        <NumberField control={control} name={`extras.${index}.amount`} label="Số tiền" unit="đ" />
      </FieldGroup>
    </div>
  );
}
