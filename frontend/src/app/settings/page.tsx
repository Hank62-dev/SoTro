"use client";

import { AppShell } from "@/components/layout/app-shell";
import { LicenseCard } from "@/components/licensing/license-card";
import { SettingsForm } from "@/components/settings/settings-form";
import { Skeleton } from "@/components/ui/skeleton";
import { useSettings } from "@/hooks/use-app-data";

export default function SettingsPage() {
  const settings = useSettings();

  return (
    <AppShell title="Cài đặt">
      {settings === undefined ? (
        <Skeleton className="h-96 w-full rounded-xl" />
      ) : (
        <div className="flex flex-col gap-4">
          {settings && <LicenseCard settings={settings} />}
          {/* key: nạp lại form khi dữ liệu được khôi phục từ bản sao lưu */}
          <SettingsForm key={settings ? "edit" : "new"} settings={settings} />
        </div>
      )}
    </AppShell>
  );
}
