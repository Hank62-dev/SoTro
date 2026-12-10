"use client";

import { useState } from "react";
import { CloudAlertIcon, CloudCheckIcon, CloudIcon, LockIcon, RefreshCwIcon } from "lucide-react";
import { ConfirmButton } from "@/components/common/confirm-button";
import { UpgradeDialog } from "@/components/licensing/upgrade-dialog";
import { SyncSetupDialog } from "@/components/sync/sync-setup-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { useSyncStatus } from "@/hooks/use-sync-status";
import { formatDateTime } from "@/lib/format";
import { disableSync, syncNow } from "@/lib/sync/engine";
import type { DeviceSettings } from "@/types";

export function SyncCard({ settings }: { settings: DeviceSettings }) {
  const status = useSyncStatus();
  const [setupOpen, setSetupOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const enabled = !!settings.sync;
  const lastSyncedAt = status.lastSyncedAt ?? settings.sync?.lastSyncedAt;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CloudIcon className="size-5 text-primary" /> Đồng bộ nhiều máy
          {!settings.isPro && <LockIcon className="size-4 text-muted-foreground" />}
        </CardTitle>
        <CardDescription>
          Dùng chung nhà trọ, phòng, phiếu thu trên điện thoại và máy tính. Mã hoá đầu-cuối: chỉ máy của bạn đọc được.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {!settings.isPro ? (
          <Button variant="outline" onClick={() => setUpgradeOpen(true)}>
            Tính năng bản Pro · Nâng cấp
          </Button>
        ) : !enabled ? (
          <Button onClick={() => setSetupOpen(true)}>
            <CloudIcon data-icon="inline-start" /> Bật đồng bộ
          </Button>
        ) : (
          <>
            <StatusLine phase={status.phase} error={status.error} lastSyncedAt={lastSyncedAt} />
            {status.phase === "locked" ? (
              <Button onClick={() => setSetupOpen(true)}>Nhập lại mật khẩu đồng bộ</Button>
            ) : (
              <Button variant="outline" onClick={() => void syncNow()} disabled={status.phase === "syncing"}>
                <RefreshCwIcon data-icon="inline-start" /> Đồng bộ ngay
              </Button>
            )}
            <ConfirmButton
              variant="ghost"
              className="text-muted-foreground"
              title="Tắt đồng bộ trên máy này?"
              description="Dữ liệu trên máy này và trên mây vẫn được giữ nguyên. Muốn bật lại cần nhập mật khẩu đồng bộ."
              confirmLabel="Tắt đồng bộ"
              onConfirm={disableSync}
            >
              Tắt đồng bộ trên máy này
            </ConfirmButton>
          </>
        )}
      </CardContent>
      <SyncSetupDialog open={setupOpen} onOpenChange={setSetupOpen} />
      <UpgradeDialog open={upgradeOpen} onOpenChange={setUpgradeOpen} />
    </Card>
  );
}

function StatusLine({ phase, error, lastSyncedAt }: { phase: string; error?: string; lastSyncedAt?: number }) {
  const last = lastSyncedAt ? `Lần cuối: ${formatDateTime(lastSyncedAt)}` : "Chưa đồng bộ lần nào";
  const [icon, text, tone] =
    phase === "syncing"
      ? [<Spinner key="i" className="size-5" />, "Đang đồng bộ…", "text-muted-foreground"]
      : phase === "locked"
        ? [<CloudAlertIcon key="i" className="size-5" />, "Mật khẩu đồng bộ đã đổi trên máy khác", "text-status-unpaid"]
        : phase === "error"
          ? [<CloudAlertIcon key="i" className="size-5" />, error ?? "Đồng bộ lỗi", "text-destructive"]
          : [<CloudCheckIcon key="i" className="size-5" />, "Đã đồng bộ", "text-status-paid"];

  return (
    <div className="flex items-start gap-2 rounded-lg border bg-muted/50 px-3 py-2 text-sm">
      <span className={tone}>{icon}</span>
      <div className="min-w-0">
        <div className={`font-medium ${tone}`}>{text}</div>
        <div className="text-muted-foreground">{last}</div>
      </div>
    </div>
  );
}
