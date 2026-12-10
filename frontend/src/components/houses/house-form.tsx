"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { LockIcon } from "lucide-react";
import { NumberField, TextField } from "@/components/common/form-fields";
import { BankCombobox } from "@/components/settings/bank-combobox";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { toBankAccountName } from "@/lib/format";
import { addHouse, updateHouse } from "@/lib/repo";
import type { House } from "@/types";

const price = (msg: string) => z.number({ error: msg }).int().nonnegative();

const schema = z.object({
  houseName: z.string().trim().min(1, "Nhập tên nhà trọ").max(60),
  bankBin: z.string().min(1, "Chọn ngân hàng"),
  bankShortName: z.string(),
  accountNumber: z.string().trim().regex(/^[0-9A-Za-z]{4,19}$/, "Số tài khoản không hợp lệ"),
  accountName: z.string().trim().min(2, "Nhập tên chủ tài khoản").max(50),
  defaultElecPrice: price("Nhập giá điện"),
  defaultWaterPrice: price("Nhập giá nước"),
  defaultServiceFee: price("Nhập phí dịch vụ"),
  footerNote: z.string().max(120),
});
type Values = z.infer<typeof schema>;

interface Props {
  /** null = tạo nhà mới */
  house: House | null;
  isPro: boolean;
  submitLabel?: string;
  onSaved?: (houseId: string) => void;
}

/** Thông tin một nhà trọ: tên, tài khoản nhận tiền (in trên phiếu thu), đơn giá mặc định. */
export function HouseForm({ house, isPro, submitLabel, onSaved }: Props) {
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: house ?? {
      houseName: "",
      bankBin: "",
      bankShortName: "",
      accountNumber: "",
      accountName: "",
      footerNote: "",
    },
  });

  async function onSubmit(v: Values) {
    const input = { ...v, accountName: toBankAccountName(v.accountName) };
    let id = house?.id;
    if (id) await updateHouse(id, input);
    else id = await addHouse(input);
    toast.success(house ? "Đã lưu thông tin nhà trọ" : `Đã tạo ${input.houseName}`);
    onSaved?.(id);
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Nhà trọ</CardTitle>
        </CardHeader>
        <CardContent>
          <TextField control={form.control} name="houseName" label="Tên nhà trọ" placeholder="Nhà trọ Cô Ba" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tài khoản nhận tiền</CardTitle>
          <CardDescription>Dùng để tạo mã VietQR trên phiếu thu của nhà này.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup className="gap-4">
            <Controller
              control={form.control}
              name="bankBin"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="bankBin">Ngân hàng</FieldLabel>
                  <BankCombobox
                    id="bankBin"
                    value={field.value}
                    invalid={fieldState.invalid}
                    onChange={(b) => {
                      field.onChange(b.bin);
                      form.setValue("bankShortName", b.shortName);
                    }}
                  />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
            <TextField control={form.control} name="accountNumber" label="Số tài khoản" inputMode="numeric" autoComplete="off" />
            <TextField
              control={form.control}
              name="accountName"
              label="Tên chủ tài khoản"
              placeholder="NGUYEN VAN A"
              autoCapitalize="characters"
              autoComplete="off"
              className="uppercase"
              description="Không dấu, đúng như trên app ngân hàng (tự chuyển khi lưu)"
            />
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Đơn giá mặc định</CardTitle>
          <CardDescription>Áp dụng cho phiếu thu mới. Phiếu đã chốt giữ nguyên giá cũ.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid grid-cols-2 gap-3">
            <NumberField control={form.control} name="defaultElecPrice" label="Giá điện" unit="đ/kWh" />
            <NumberField control={form.control} name="defaultWaterPrice" label="Giá nước" unit="đ/m³" />
            <div className="col-span-2">
              <NumberField
                control={form.control}
                name="defaultServiceFee"
                label="Phí dịch vụ/phòng"
                unit="đ"
                description="Rác, wifi... Gợi ý sẵn khi thêm phòng mới"
              />
            </div>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Ghi chú cuối phiếu {!isPro && <LockIcon className="size-4 text-muted-foreground" />}
          </CardTitle>
          <CardDescription>{isPro ? "Hiển thị ở cuối mỗi phiếu thu" : "Tính năng bản Pro"}</CardDescription>
        </CardHeader>
        <CardContent>
          <Controller
            control={form.control}
            name="footerNote"
            render={({ field }) => (
              <Textarea
                {...field}
                disabled={!isPro}
                rows={2}
                className="text-base"
                placeholder="VD: Vui lòng thanh toán trước ngày 05 hàng tháng"
              />
            )}
          />
        </CardContent>
      </Card>

      <Button type="submit" size="lg" disabled={form.formState.isSubmitting}>
        {submitLabel ?? "Lưu"}
      </Button>
    </form>
  );
}

