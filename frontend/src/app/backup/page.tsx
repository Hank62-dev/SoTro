"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { DownloadIcon, ShieldCheckIcon, UploadIcon } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { exportBackup, parseBackup, restoreBackup, type BackupFile } from "@/lib/backup";
import { formatDateTime } from "@/lib/format";

export default function BackupPage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<BackupFile | null>(null);

  async function onExport() {
    const { blob, fileName, data } = await exportBackup();
    const file = new File([blob], fileName, { type: "application/json" });
    // Mobile: chia sẻ thẳng lên Zalo "Cloud của tôi"/Google Drive; desktop: tải file.
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: fileName });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    toast.success(`Đã xuất ${data.rooms.length} phòng, ${data.invoices.length} phiếu thu`);
  }

  async function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      setPending(await parseBackup(file));
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  async function confirmRestore() {
    if (!pending) return;
    await restoreBackup(pending);
    toast.success("Đã khôi phục dữ liệu");
    setPending(null);
  }

  return (
    <AppShell title="Sao lưu dữ liệu">
      <div className="flex flex-col gap-4">
        <Alert>
          <ShieldCheckIcon />
          <AlertTitle>Dữ liệu chỉ nằm trên máy này</AlertTitle>
          <AlertDescription>
            Chúng tôi không lưu thông tin khách thuê lên máy chủ. Hãy xuất file sao lưu mỗi tháng và gửi vào Zalo &ldquo;Cloud của tôi&rdquo; phòng khi mất máy.
          </AlertDescription>
        </Alert>

        <Card>
          <CardHeader>
            <CardTitle>Xuất file sao lưu</CardTitle>
            <CardDescription>Toàn bộ phòng, phiếu thu và cài đặt (file .json)</CardDescription>
          </CardHeader>
          <CardContent>
            <Button className="w-full" onClick={onExport}>
              <DownloadIcon data-icon="inline-start" /> Xuất sao lưu
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Khôi phục từ file</CardTitle>
            <CardDescription>Dữ liệu hiện tại trên máy sẽ bị thay thế.</CardDescription>
          </CardHeader>
          <CardContent>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onPickFile} />
            <Button variant="outline" className="w-full" onClick={() => fileRef.current?.click()}>
              <UploadIcon data-icon="inline-start" /> Chọn file sao lưu
            </Button>
          </CardContent>
        </Card>
      </div>

      <AlertDialog open={!!pending} onOpenChange={(o) => !o && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Khôi phục bản sao lưu?</AlertDialogTitle>
            <AlertDialogDescription>
              {pending &&
                `Bản sao lưu lúc ${formatDateTime(pending.exportedAt)}: ${pending.rooms.length} phòng, ${pending.invoices.length} phiếu thu. Toàn bộ dữ liệu hiện tại sẽ bị ghi đè.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Huỷ</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmRestore}>
              Ghi đè & khôi phục
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
