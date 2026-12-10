"use client";

import { useRef } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ImageIcon, ImageUpIcon, LockIcon, Trash2Icon } from "lucide-react";
import { NumberField, TextField } from "@/components/common/form-fields";
import { BankCombobox } from "@/components/settings/bank-combobox";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { HOUSE_LOGO_MAX_PX } from "@/config/constants";
import { env } from "@/config/env";
import { currentBillingMonth, formatMonth, toBankAccountName } from "@/lib/format";
import { resizeImageToDataUrl } from "@/lib/image";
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
  logo: z.string().optional(),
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

      <ReceiptBrandingCard control={form.control} isPro={isPro} onLogo={(v) => form.setValue("logo", v, { shouldDirty: true })} />

      <Button type="submit" size="lg" disabled={form.formState.isSubmitting}>
        {submitLabel ?? "Lưu"}
      </Button>
    </form>
  );
}


/** Logo + lời nhắn cuối phiếu (Pro), kèm xem trước đầu & cuối phiếu thu gửi khách. */
function ReceiptBrandingCard({
  control,
  isPro,
  onLogo,
}: {
  control: import("react-hook-form").Control<Values>;
  isPro: boolean;
  onLogo: (dataUrl: string | undefined) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [houseName, footerNote, logo] = useWatch({ control, name: ["houseName", "footerNote", "logo"] });

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      onLogo(await resizeImageToDataUrl(file, HOUSE_LOGO_MAX_PX));
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Phiếu thu gửi khách {!isPro && <LockIcon className="size-4 text-muted-foreground" />}
        </CardTitle>
        <CardDescription>
          {isPro
            ? "Logo in ở đầu phiếu; lời nhắn thay cho dòng quảng cáo ở cuối phiếu."
            : `Bản Pro: thêm logo nhà trọ và thay dòng “${env.watermarkText}” ở cuối phiếu bằng lời nhắn của bạn.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Field>
          <FieldLabel>Logo / ảnh nhà trọ</FieldLabel>
          <div className="flex items-center gap-3">
            <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-muted/50">
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logo} alt="Logo nhà trọ" className="size-full object-contain" />
              ) : (
                <ImageIcon className="size-6 text-muted-foreground" />
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={pick} />
            <Button type="button" variant="outline" disabled={!isPro} onClick={() => fileRef.current?.click()}>
              <ImageUpIcon data-icon="inline-start" /> {logo ? "Đổi ảnh" : "Chọn ảnh"}
            </Button>
            {logo && (
              <Button type="button" variant="ghost" size="icon" aria-label="Xoá logo" disabled={!isPro} onClick={() => onLogo(undefined)}>
                <Trash2Icon />
              </Button>
            )}
          </div>
        </Field>

        <Controller
          control={control}
          name="footerNote"
          render={({ field }) => (
            <Field>
              <FieldLabel htmlFor="footerNote">Lời nhắn cuối phiếu</FieldLabel>
              <Textarea
                {...field}
                id="footerNote"
                disabled={!isPro}
                rows={2}
                className="text-base"
                placeholder="VD: Vui lòng thanh toán trước ngày 05 hàng tháng. Liên hệ: 0909 123 456"
              />
            </Field>
          )}
        />

        <div>
          <div className="mb-1.5 text-sm font-medium text-muted-foreground">Xem trước</div>
          {/* Màu cố định giống ảnh phiếu thật (luôn nền trắng) */}
          <div className="rounded-xl border bg-white p-4 text-center text-slate-900">
            {isPro && logo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" className="mx-auto mb-1.5 h-10 max-w-[120px] object-contain" />
            )}
            <div className="font-bold">{houseName || "Tên nhà trọ"}</div>
            <div className="text-xs text-slate-500">Phiếu báo tiền phòng tháng {formatMonth(currentBillingMonth())}</div>
            <div className="my-3 space-y-1 border-y border-dashed border-slate-300 py-2 text-left text-xs text-slate-400">
              <div className="h-2 w-3/4 rounded bg-slate-100" />
              <div className="h-2 w-1/2 rounded bg-slate-100" />
              <div className="h-2 w-2/3 rounded bg-slate-100" />
            </div>
            <div className={isPro && !footerNote ? "text-xs text-slate-300 italic" : "text-xs text-slate-500"}>
              {isPro ? footerNote || "(Chưa có lời nhắn — cuối phiếu để trống)" : env.watermarkText}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
