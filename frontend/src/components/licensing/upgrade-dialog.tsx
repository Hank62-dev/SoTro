"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { BadgeCheckIcon, CrownIcon, RotateCcwIcon } from "lucide-react";
import { CopyButton } from "@/components/common/copy-button";
import { PaymentCountdown } from "@/components/licensing/payment-countdown";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { ORDER_STATUS, PENDING_ORDER_STORAGE_KEY } from "@/config/constants";
import { env } from "@/config/env";
import { api, type ApiError, type CreateOrderResult } from "@/lib/api-client";
import { getDeviceId } from "@/lib/device";
import { formatMoney } from "@/lib/format";
import { activatePro } from "@/lib/repo";

type Step =
  | { kind: "intro" }
  | { kind: "paying"; order: CreateOrderResult }
  /** order: đơn vừa hết hạn — vẫn theo dõi vì khách có thể đã chuyển khoản sát giờ (server vẫn cấp mã). */
  | { kind: "expired"; order?: CreateOrderResult }
  | { kind: "done"; licenseKey: string };

const BENEFITS = [
  "Không giới hạn số phòng và số nhà trọ",
  "Đồng bộ nhiều máy, mã hoá đầu-cuối",
  "Logo nhà trọ + lời nhắn riêng trên phiếu, không quảng cáo",
  "Nhắc nợ: gom tháng còn nợ, gửi tin kèm số tài khoản",
  "Gửi phiếu cả nhà một lần",
  "Báo cáo doanh thu theo năm",
];

export function UpgradeDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  // Khôi phục đơn đang chờ (người dùng đã tắt app sau khi chuyển khoản).
  const [step, setStep] = useState<Step>(() => {
    const saved = typeof window === "undefined" ? null : localStorage.getItem(PENDING_ORDER_STORAGE_KEY);
    return saved ? { kind: "paying", order: JSON.parse(saved) as CreateOrderResult } : { kind: "intro" };
  });
  const [plan, setPlan] = useState<{ proPriceVnd: number; maxDevicesPerKey: number } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || plan) return;
    api.getProPlan().then(setPlan).catch((e: Error) => toast.error(e.message));
  }, [open, plan]);

  // Polling trạng thái đơn cho tới khi webhook SePay báo đã thanh toán.
  // Đơn hết hạn vẫn tiếp tục hỏi (khi đang mở hộp thoại): tiền vào muộn thì server vẫn cấp mã.
  const watched = step.kind === "paying" || (step.kind === "expired" && open) ? (step.order ?? null) : null;
  const stillPaying = step.kind === "paying";
  useEffect(() => {
    if (!watched) return;
    const deviceId = getDeviceId();
    const timer = setInterval(async () => {
      try {
        const s = await api.getOrderStatus(watched.orderCode, deviceId);
        if (s.status === ORDER_STATUS.PAID && s.licenseKey) {
          clearInterval(timer);
          localStorage.removeItem(PENDING_ORDER_STORAGE_KEY);
          await activatePro(s.licenseKey);
          setStep({ kind: "done", licenseKey: s.licenseKey });
        } else if (s.status === ORDER_STATUS.EXPIRED && stillPaying) {
          setStep({ kind: "expired", order: watched });
        }
      } catch (e) {
        if ((e as ApiError).status === 404) {
          clearInterval(timer);
          localStorage.removeItem(PENDING_ORDER_STORAGE_KEY);
          setStep({ kind: "intro" });
        }
        // lỗi mạng → bỏ qua, lần sau thử lại
      }
    }, env.orderPollIntervalMs);
    return () => clearInterval(timer);
  }, [watched, stillPaying]);

  // Hết giờ trên máy → chuyển ngay sang màn hết hạn (không đợi lượt hỏi server kế tiếp).
  // Giữ đơn trong localStorage: mở lại hộp thoại vẫn nhận được mã nếu tiền vào muộn.
  const onCountdownExpired = useCallback(() => {
    setStep((s) => (s.kind === "paying" ? { kind: "expired", order: s.order } : s));
  }, []);

  async function startPayment() {
    setBusy(true);
    try {
      const order = await api.createOrder(getDeviceId());
      localStorage.setItem(PENDING_ORDER_STORAGE_KEY, JSON.stringify(order));
      setStep({ kind: "paying", order });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function handleOpenChange(o: boolean) {
    onOpenChange(o);
    // Đơn đang chờ (kể cả vừa hết hạn) được giữ lại để mở lại vẫn nhận được mã.
    const keep = step.kind === "paying" || (step.kind === "expired" && !!step.order);
    if (!o && !keep) setStep({ kind: "intro" });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[94dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CrownIcon className="size-5 text-status-unpaid" /> Nâng cấp bản Pro
          </DialogTitle>
          <DialogDescription>Thanh toán một lần, dùng mãi mãi.</DialogDescription>
        </DialogHeader>

        {step.kind === "intro" && (
          <div className="flex flex-col gap-4">
            <ul className="space-y-2">
              {BENEFITS.map((b) => (
                <li key={b} className="flex items-center gap-2">
                  <BadgeCheckIcon className="size-5 text-status-paid" /> {b}
                </li>
              ))}
              {plan && (
                <li className="flex items-center gap-2">
                  <BadgeCheckIcon className="size-5 text-status-paid" /> Dùng trên tối đa {plan.maxDevicesPerKey} thiết bị
                </li>
              )}
            </ul>
            <div className="text-center text-3xl font-bold text-primary">
              {plan ? formatMoney(plan.proPriceVnd) : <Skeleton className="mx-auto h-9 w-40" />}
            </div>
            <Button size="lg" onClick={startPayment} disabled={busy || !plan}>
              {busy && <Spinner data-icon="inline-start" />} Thanh toán bằng VietQR
            </Button>
          </div>
        )}

        {step.kind === "paying" && (
          <div className="flex flex-col items-center gap-3">
            <PaymentCountdown expiresAt={step.order.expiresAt} onExpired={onCountdownExpired} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={step.order.payment.qrImageUrl} alt="Mã QR thanh toán" className="size-64 rounded-lg border object-contain" />
            <div className="w-full divide-y rounded-xl border text-sm">
              <PayLine label="Ngân hàng" value={step.order.payment.bankName} />
              <PayLine label="Số TK" value={step.order.payment.accountNumber} copy />
              <PayLine label="Chủ TK" value={step.order.payment.accountName} />
              <PayLine label="Số tiền" value={formatMoney(step.order.payment.amount)} copyValue={String(step.order.payment.amount)} />
              <PayLine label="Nội dung" value={step.order.payment.transferContent} copy strong />
            </div>
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Spinner /> Đang chờ xác nhận thanh toán tự động...
            </p>
            <p className="text-center text-xs text-muted-foreground">
              Giữ nguyên nội dung chuyển khoản để hệ thống tự kích hoạt. Nếu lỡ tắt ứng dụng, mở lại mục Nâng cấp để nhận mã.
            </p>
          </div>
        )}

        {step.kind === "expired" && (
          <div className="flex flex-col gap-3">
            {step.order && (
              <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                <Spinner /> Vẫn đang chờ tiền cho đơn {step.order.orderCode}...
              </p>
            )}
            <Alert>
              <AlertTitle>Đơn hàng đã hết hạn</AlertTitle>
              <AlertDescription>
                Nếu bạn đã chuyển khoản đúng nội dung, cứ giữ cửa sổ này mở: hệ thống vẫn tự kích hoạt khi nhận được tiền. Nếu chưa chuyển, tạo mã mới để
                thanh toán.
              </AlertDescription>
            </Alert>
            <Button onClick={startPayment} disabled={busy}>
              <RotateCcwIcon data-icon="inline-start" /> Tạo mã thanh toán mới
            </Button>
          </div>
        )}

        {step.kind === "done" && (
          <div className="flex flex-col items-center gap-3 text-center">
            <BadgeCheckIcon className="size-14 text-status-paid" />
            <div className="text-lg font-bold">Đã kích hoạt Pro!</div>
            <p className="text-sm text-muted-foreground">
              Lưu lại mã dưới đây để kích hoạt trên máy khác hoặc khi cài lại ứng dụng.
            </p>
            <div className="flex w-full items-center justify-between rounded-xl border bg-muted/60 py-1 pr-1 pl-4 font-mono text-lg font-bold">
              {step.licenseKey}
              <CopyButton value={step.licenseKey} label="mã kích hoạt" />
            </div>
            <Button className="w-full" onClick={() => handleOpenChange(false)}>
              Xong
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function PayLine({ label, value, copy, copyValue, strong }: { label: string; value: string; copy?: boolean; copyValue?: string; strong?: boolean }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-2 py-1 pr-1 pl-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="flex items-center gap-1">
        <span className={strong ? "font-bold text-primary" : "font-medium"}>{value}</span>
        {(copy || copyValue) && <CopyButton value={copyValue ?? value} label={label} />}
      </span>
    </div>
  );
}
