"use client";

import { useState } from "react";
import { BadgeCheckIcon, CrownIcon, KeyRoundIcon } from "lucide-react";
import { CopyButton } from "@/components/common/copy-button";
import { RestoreKeyDialog } from "@/components/licensing/restore-key-dialog";
import { UpgradeDialog } from "@/components/licensing/upgrade-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { env } from "@/config/env";
import type { DeviceSettings } from "@/types";

export function LicenseCard({ settings }: { settings: DeviceSettings }) {
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {settings.isPro ? <BadgeCheckIcon className="size-5 text-status-paid" /> : <CrownIcon className="size-5 text-status-unpaid" />}
          {settings.isPro ? "Bản Pro" : "Bản Free"}
        </CardTitle>
        <CardDescription>
          {settings.isPro ? "Cảm ơn bạn đã ủng hộ!" : `Tối đa ${env.freeHouseLimit} nhà, ${env.freeRoomLimit} phòng, phiếu thu có dòng quảng cáo.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {settings.isPro && settings.licenseKey ? (
          <div className="flex items-center justify-between rounded-lg border bg-muted/60 py-1 pr-1 pl-3 font-mono font-semibold">
            {settings.licenseKey}
            <CopyButton value={settings.licenseKey} label="mã kích hoạt" />
          </div>
        ) : (
          <>
            <Button onClick={() => setUpgradeOpen(true)}>
              <CrownIcon data-icon="inline-start" /> Nâng cấp Pro
            </Button>
            <Button variant="outline" onClick={() => setRestoreOpen(true)}>
              <KeyRoundIcon data-icon="inline-start" /> Tôi đã có mã kích hoạt
            </Button>
          </>
        )}
      </CardContent>
      <UpgradeDialog open={upgradeOpen} onOpenChange={setUpgradeOpen} />
      <RestoreKeyDialog open={restoreOpen} onOpenChange={setRestoreOpen} />
    </Card>
  );
}
