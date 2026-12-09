"use client";

import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ReceiptTextIcon } from "lucide-react";
import { NumberField, TextField } from "@/components/common/form-fields";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import { calculateBill } from "@/lib/billing";
import { formatMoney, formatNumber } from "@/lib/format";
import { upsertInvoice } from "@/lib/repo";
import type { Invoice, LandlordSettings, Room } from "@/types";

interface Props {
  room: Room;
  billingMonth: string;
  settings: LandlordSettings;
  existing?: Invoice;
  onSaved: (invoice: Invoice) => void;
}

const required = (msg: string) => z.number({ error: msg }).int().nonnegative();

export function MeterForm({ room, billingMonth, settings, existing, onSaved }: Props) {
  // Hoá đơn đã có → giữ chỉ số cũ & đơn giá đã chốt; hoá đơn mới → lấy chỉ số cuối của phòng & đơn giá hiện tại.
  const prevElec = existing?.prevElec ?? room.lastElecIndex;
  const prevWater = existing?.prevWater ?? room.lastWaterIndex;
  const elecPrice = existing?.elecPrice ?? settings.defaultElecPrice;
  const waterPrice = existing?.waterPrice ?? settings.defaultWaterPrice;

  const schema = z.object({
    currElec: required("Nhập chỉ số điện mới").min(prevElec, `Phải ≥ chỉ số cũ (${formatNumber(prevElec)})`),
    currWater: required("Nhập chỉ số nước mới").min(prevWater, `Phải ≥ chỉ số cũ (${formatNumber(prevWater)})`),
    extraFee: z.number().int(),
    extraNote: z.string().max(60).optional(),
  });
  type Values = z.infer<typeof schema>;

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      currElec: existing?.currElec,
      currWater: existing?.currWater,
      extraFee: existing?.extraFee ?? 0,
      extraNote: existing?.extraNote ?? "",
    },
  });

  const [currElec, currWater, extraFee] = useWatch({ control: form.control, name: ["currElec", "currWater", "extraFee"] });
  const preview = calculateBill({
    prevElec,
    currElec: currElec ?? prevElec,
    elecPrice,
    prevWater,
    currWater: currWater ?? prevWater,
    waterPrice,
    baseRent: room.baseRent,
    serviceFee: room.serviceFee,
    extraFee: extraFee ?? 0,
  });

  async function onSubmit(v: Values) {
    try {
      onSaved(await upsertInvoice(room, billingMonth, v));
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

      <details className="group rounded-lg border px-3 py-2 open:pb-3">
        <summary className="flex h-10 cursor-pointer list-none items-center text-sm font-medium text-muted-foreground">
          + Khoản thu thêm / giảm trừ
        </summary>
        <FieldGroup className="mt-2 gap-3">
          <NumberField control={form.control} name="extraFee" label="Số tiền" unit="đ" />
          <TextField control={form.control} name="extraNote" label="Ghi chú" placeholder="VD: Sửa vòi nước" />
        </FieldGroup>
      </details>

      <div className="space-y-1.5 rounded-xl bg-muted/60 p-4 text-sm">
        <Line label="Tiền phòng" value={room.baseRent} />
        <Line label={`Điện ${formatNumber(preview.elecUsage)} kWh × ${formatNumber(elecPrice)}`} value={preview.elecAmount} />
        <Line label={`Nước ${formatNumber(preview.waterUsage)} m³ × ${formatNumber(waterPrice)}`} value={preview.waterAmount} />
        {room.serviceFee > 0 && <Line label="Dịch vụ" value={room.serviceFee} />}
        {!!extraFee && <Line label="Khoản khác" value={extraFee} />}
        <Separator className="my-2" />
        <div className="flex items-center justify-between">
          <span className="font-semibold">Tổng cộng</span>
          <span className="text-xl font-bold text-primary tabular-nums">{formatMoney(preview.total)}</span>
        </div>
      </div>

      <Button type="submit" size="lg" disabled={form.formState.isSubmitting}>
        <ReceiptTextIcon data-icon="inline-start" />
        {existing ? "Lưu & xem phiếu" : "Chốt số & tạo phiếu"}
      </Button>
    </form>
  );
}

function Line({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium tabular-nums">{formatMoney(value)}</span>
    </div>
  );
}
