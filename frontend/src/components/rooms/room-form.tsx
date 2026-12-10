"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { NumberField, TextField } from "@/components/common/form-fields";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { addRoom, updateRoom, type RoomInput } from "@/lib/repo";
import type { LandlordSettings, Room } from "@/types";

const money = (msg: string) => z.number({ error: msg }).int().nonnegative();

const schema = z.object({
  roomCode: z.string().trim().min(1, "Nhập tên/mã phòng").max(20),
  tenantName: z.string().trim().min(1, "Nhập tên khách thuê").max(60),
  tenantPhone: z
    .string()
    .trim()
    .regex(/^(\+?84|0)\d{9,10}$|^$/, "Số điện thoại không hợp lệ")
    .optional(),
  baseRent: money("Nhập tiền phòng"),
  serviceFee: money("Nhập phí dịch vụ"),
  lastElecIndex: money("Nhập chỉ số điện hiện tại"),
  lastWaterIndex: money("Nhập chỉ số nước hiện tại"),
});
type Values = z.infer<typeof schema>;

interface Props {
  room?: Room;
  settings: LandlordSettings | null;
  onDone: () => void;
}

export function RoomForm({ room, settings, onDone }: Props) {
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: room ?? {
      roomCode: "",
      tenantName: "",
      tenantPhone: "",
      serviceFee: settings?.defaultServiceFee,
    },
  });

  async function onSubmit(v: Values) {
    const input: RoomInput = { ...v, tenantPhone: v.tenantPhone || undefined };
    if (room) await updateRoom(room.id, input);
    else if (settings) await addRoom(settings.id, input);
    toast.success(room ? "Đã cập nhật phòng" : `Đã thêm phòng ${v.roomCode}`);
    onDone();
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-5">
      <FieldGroup className="gap-4">
        <div className="grid grid-cols-[2fr_3fr] gap-3">
          <TextField control={form.control} name="roomCode" label="Phòng" placeholder="P.101" autoFocus={!room} />
          <TextField control={form.control} name="tenantName" label="Khách thuê" placeholder="Nguyễn Văn A" autoComplete="off" />
        </div>
        <TextField control={form.control} name="tenantPhone" label="SĐT khách (không bắt buộc)" type="tel" inputMode="tel" />
        <div className="grid grid-cols-2 gap-3">
          <NumberField control={form.control} name="baseRent" label="Tiền phòng" unit="đ" />
          <NumberField control={form.control} name="serviceFee" label="Dịch vụ/tháng" unit="đ" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <NumberField
            control={form.control}
            name="lastElecIndex"
            label="Chỉ số điện"
            unit="kWh"
            description={room ? "Chỉ số cuối đã chốt" : "Số hiện tại trên công tơ"}
          />
          <NumberField
            control={form.control}
            name="lastWaterIndex"
            label="Chỉ số nước"
            unit="m³"
            description={room ? "Chỉ số cuối đã chốt" : "Số hiện tại trên đồng hồ"}
          />
        </div>
      </FieldGroup>
      <Button type="submit" size="lg" disabled={form.formState.isSubmitting}>
        {room ? "Lưu thay đổi" : "Thêm phòng"}
      </Button>
    </form>
  );
}
