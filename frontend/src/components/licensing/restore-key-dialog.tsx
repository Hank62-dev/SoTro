"use client";

import { useState } from "react";
import { toast } from "sonner";
import { KeyRoundIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { activateLicenseOnThisDevice } from "@/lib/licensing";

export function RestoreKeyDialog({
  open,
  onOpenChange,
  onActivated,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onActivated?: () => void;
}) {
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const normalized = key.trim().toUpperCase();
    if (!normalized) return setError("Nhập mã kích hoạt");
    setBusy(true);
    setError(null);
    try {
      const r = await activateLicenseOnThisDevice(normalized);
      toast.success(`Đã kích hoạt Pro (${r.devicesUsed}/${r.maxDevices} thiết bị)`, {
        description: onActivated ? undefined : "Mã chỉ mở khoá Pro. Để chuyển phòng & phiếu thu từ máy cũ, dùng Sao lưu → Khôi phục.",
      });
      onActivated?.();
      onOpenChange(false);
      setKey("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nhập mã kích hoạt</DialogTitle>
          <DialogDescription>
            Dùng khi đổi điện thoại hoặc cài thêm máy. Mã chỉ mở khoá Pro, không chuyển dữ liệu phòng — dữ liệu chuyển bằng file sao lưu.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Field data-invalid={!!error}>
            <FieldLabel htmlFor="license-key">Mã kích hoạt</FieldLabel>
            <Input
              id="license-key"
              value={key}
              onChange={(e) => setKey(e.target.value.toUpperCase())}
              placeholder="PRO-XXXX-XXXX-XXXX"
              autoCapitalize="characters"
              autoComplete="off"
              className="font-mono uppercase"
              aria-invalid={!!error}
            />
            {error && <FieldError>{error}</FieldError>}
          </Field>
          <Button type="submit" disabled={busy}>
            {busy ? <Spinner data-icon="inline-start" /> : <KeyRoundIcon data-icon="inline-start" />}
            Kích hoạt
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
