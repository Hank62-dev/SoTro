"use client";

import { useRouter } from "next/navigation";
import { Trash2Icon } from "lucide-react";
import { ConfirmButton } from "@/components/common/confirm-button";
import { HouseForm } from "@/components/houses/house-form";
import { AppShell } from "@/components/layout/app-shell";
import { LicenseCard } from "@/components/licensing/license-card";
import { ThemeCard } from "@/components/settings/theme-card";
import { SyncCard } from "@/components/sync/sync-card";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/config/constants";
import { useActiveHouse, useDeviceSettings, useHouses } from "@/hooks/use-app-data";
import { deleteHouse } from "@/lib/repo";

export default function SettingsPage() {
  const router = useRouter();
  const device = useDeviceSettings();
  const house = useActiveHouse();
  const houses = useHouses();

  if (device === undefined || house === undefined || houses === undefined)
    return (
      <AppShell title="Cài đặt">
        <Skeleton className="h-96 w-full rounded-xl" />
      </AppShell>
    );

  return (
    <AppShell title="Cài đặt">
      {!house ? (
        // Lần đầu: chỉ cần thông tin nhà trọ để bắt đầu
        <div className="flex flex-col gap-4">
          <HouseForm house={null} isPro={device.isPro} submitLabel="Lưu & bắt đầu" onSaved={() => router.push(ROUTES.home)} />
          <ThemeCard />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <LicenseCard settings={device} />
          <SyncCard settings={device} />

          <div className="pt-2">
            <h2 className="text-lg font-bold">{house.houseName}</h2>
            {houses.length > 1 && <p className="text-sm text-muted-foreground">Đổi nhà trọ bằng cách chạm vào tên nhà ở trang Phòng.</p>}
          </div>
          {/* key: nạp lại form khi đổi nhà */}
          <HouseForm key={house.id} house={house} isPro={device.isPro} submitLabel="Lưu thông tin nhà trọ" />

          {houses.length > 1 && (
            <ConfirmButton
              variant="outline"
              className="text-destructive"
              title={`Xoá ${house.houseName}?`}
              description="Toàn bộ phòng và phiếu thu của nhà này sẽ bị xoá (cả trên các máy đang đồng bộ). Không thể hoàn tác."
              confirmLabel="Xoá nhà trọ"
              onConfirm={() => deleteHouse(house.id)}
            >
              <Trash2Icon data-icon="inline-start" /> Xoá nhà trọ này
            </ConfirmButton>
          )}

          <ThemeCard />
        </div>
      )}
    </AppShell>
  );
}
