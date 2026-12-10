"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CloudIcon, KeyRoundIcon, TriangleAlertIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { env } from "@/config/env";
import type { SyncPullResult } from "@/lib/api-client";
import { WrongPassphraseError } from "@/lib/sync/crypto";
import { createVault, inspectCloud, joinVault, resetVault } from "@/lib/sync/engine";

type Step = { kind: "loading" } | { kind: "error"; message: string } | { kind: "create" } | { kind: "join"; remote: SyncPullResult } | { kind: "reset" };

/**
 * Bật đồng bộ trên máy này:
 * - Trên mây chưa có dữ liệu → tạo mật khẩu đồng bộ (máy đầu tiên).
 * - Đã có → nhập mật khẩu đã tạo trên máy khác; dữ liệu hai bên được gộp.
 * - Quên mật khẩu → tạo lại bản trên mây từ máy này.
 */
export function SyncSetupDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [step, setStep] = useState<Step>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    inspectCloud()
      .then((remote) => alive && setStep(remote.version > 0 ? { kind: "join", remote } : { kind: "create" }))
      .catch((e: Error) => alive && setStep({ kind: "error", message: e.message }));
    return () => {
      alive = false;
    };
  }, [open, attempt]);

  function close(o: boolean) {
    onOpenChange(o);
    if (!o) setStep({ kind: "loading" });
  }

  function done(message: string) {
    toast.success(message);
    close(false);
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CloudIcon className="size-5 text-primary" />
            {step.kind === "join" ? "Kết nối với dữ liệu trên mây" : step.kind === "reset" ? "Tạo lại mật khẩu đồng bộ" : "Bật đồng bộ nhiều máy"}
          </DialogTitle>
          <DialogDescription>
            Dữ liệu được mã hoá ngay trên máy bằng mật khẩu đồng bộ. Máy chủ (kể cả chúng tôi) không đọc được.
          </DialogDescription>
        </DialogHeader>

        {step.kind === "loading" && (
          <div className="flex justify-center py-6">
            <Spinner className="size-6" />
          </div>
        )}

        {step.kind === "error" && (
          <div className="flex flex-col gap-3">
            <Alert variant="destructive">
              <TriangleAlertIcon />
              <AlertDescription>{step.message}</AlertDescription>
            </Alert>
            <Button
              variant="outline"
              onClick={() => {
                setStep({ kind: "loading" });
                setAttempt((a) => a + 1);
              }}
            >
              Thử lại
            </Button>
          </div>
        )}

        {step.kind === "create" && (
          <NewPassphraseForm
            hint="Đây là máy đầu tiên bật đồng bộ. Tạo mật khẩu rồi nhập đúng mật khẩu này trên các máy khác."
            submitLabel="Bật đồng bộ"
            onSubmit={async (p) => {
              await createVault(p);
              done("Đã bật đồng bộ");
            }}
          />
        )}

        {step.kind === "join" && (
          <JoinForm
            remote={step.remote}
            onForgot={() => setStep({ kind: "reset" })}
            onDone={() => done("Đã kết nối, dữ liệu hai máy đã được gộp")}
          />
        )}

        {step.kind === "reset" && (
          <NewPassphraseForm
            warning="Bản trên mây sẽ được tạo lại từ dữ liệu của máy này. Dữ liệu chỉ có ở máy khác (chưa đồng bộ về đây) sẽ không còn trên mây, và các máy khác phải nhập mật khẩu mới."
            submitLabel="Tạo lại bản trên mây"
            destructive
            onSubmit={async (p) => {
              await resetVault(p);
              done("Đã tạo lại bản đồng bộ với mật khẩu mới");
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function JoinForm({ remote, onForgot, onDone }: { remote: SyncPullResult; onForgot: () => void; onDone: () => void }) {
  const [passphrase, setPassphrase] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!passphrase) return setError("Nhập mật khẩu đồng bộ");
    setBusy(true);
    setError(null);
    try {
      await joinVault(passphrase, remote);
      onDone();
    } catch (err) {
      setError(err instanceof WrongPassphraseError ? "Mật khẩu đồng bộ không đúng" : (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field data-invalid={!!error}>
        <FieldLabel htmlFor="sync-pass">Mật khẩu đồng bộ</FieldLabel>
        <Input
          id="sync-pass"
          type="password"
          autoComplete="current-password"
          value={passphrase}
          onChange={(e) => setPassphrase(e.target.value)}
          aria-invalid={!!error}
          autoFocus
        />
        <FieldDescription>Mật khẩu bạn đã tạo khi bật đồng bộ trên máy khác.</FieldDescription>
        {error && <FieldError>{error}</FieldError>}
      </Field>
      <Button type="submit" disabled={busy}>
        {busy ? <Spinner data-icon="inline-start" /> : <KeyRoundIcon data-icon="inline-start" />}
        Kết nối
      </Button>
      <Button type="button" variant="link" className="h-auto text-muted-foreground" onClick={onForgot}>
        Quên mật khẩu đồng bộ?
      </Button>
    </form>
  );
}

function NewPassphraseForm(props: {
  hint?: string;
  warning?: string;
  submitLabel: string;
  destructive?: boolean;
  onSubmit: (passphrase: string) => Promise<void>;
}) {
  const [passphrase, setPassphrase] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const min = env.syncMinPassphraseLength;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (passphrase.length < min) return setError(`Mật khẩu tối thiểu ${min} ký tự`);
    if (passphrase !== confirm) return setError("Hai lần nhập không khớp");
    setBusy(true);
    setError(null);
    try {
      await props.onSubmit(passphrase);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {props.hint && <p className="text-sm text-muted-foreground">{props.hint}</p>}
      {props.warning && (
        <Alert variant="destructive">
          <TriangleAlertIcon />
          <AlertDescription>{props.warning}</AlertDescription>
        </Alert>
      )}
      <FieldGroup className="gap-3">
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="sync-new">Mật khẩu đồng bộ</FieldLabel>
          <Input id="sync-new" type="password" autoComplete="new-password" value={passphrase} onChange={(e) => setPassphrase(e.target.value)} autoFocus />
        </Field>
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="sync-confirm">Nhập lại mật khẩu</FieldLabel>
          <Input id="sync-confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          {error && <FieldError>{error}</FieldError>}
        </Field>
      </FieldGroup>
      <p className="text-sm text-muted-foreground">
        Hãy ghi lại mật khẩu này. Quên mật khẩu thì không mở được bản trên mây (dữ liệu trên từng máy vẫn còn).
      </p>
      <Button type="submit" variant={props.destructive ? "destructive" : "default"} disabled={busy}>
        {busy && <Spinner data-icon="inline-start" />}
        {props.submitLabel}
      </Button>
    </form>
  );
}
