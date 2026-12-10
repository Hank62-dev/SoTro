"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { FileJsonIcon, FileSpreadsheetIcon, ShieldCheckIcon, UploadIcon, TriangleAlertIcon } from "lucide-react";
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
import { Spinner } from "@/components/ui/spinner";
import { exportBackup, parseBackup, restoreBackup, snapshot, type BackupFile } from "@/lib/backup";
import { activateLicenseOnThisDevice } from "@/lib/licensing";
import { shareOrDownloadFile } from "@/lib/share";
import { formatDateTime } from "@/lib/format";

export default function BackupPage() {
  const fileRef = useRef<HTMLInputElement>(null);
  // exact=false: dựng lại từ Excel (không có sheet sao lưu ẩn) → hiện cảnh báo
  const [pending, setPending] = useState<{ data: BackupFile; exact: boolean; warnings: string[] } | null>(null);

  const [exporting, setExporting] = useState<"json" | "excel" | null>(null);

  async function onExport(format: "json" | "excel") {
    setExporting(format);
    try {
      const { blob, fileName } =
        format === "json" ? await exportBackup() : await (await import("@/lib/export-excel")).exportExcel(await snapshot());
      // Mobile: chia sẻ thẳng lên Zalo "Cloud của tôi"/Google Drive; desktop: tải file.
      const result = await shareOrDownloadFile(blob, fileName);
      if (result === "downloaded") toast.success(`Đã tải ${fileName}`);
    } catch (e) {
      toast.error(`Xuất file thất bại: ${(e as Error).message}`);
    } finally {
      setExporting(null);
    }
  }

  async function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const isExcel = /\.xlsx$/i.test(file.name) || file.type.includes("spreadsheetml");
      setPending(
        isExcel
          ? await (await import("@/lib/import-excel")).parseExcelBackup(file)
          : { data: await parseBackup(file), exact: true, warnings: [] },
      );
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  async function confirmRestore() {
    if (!pending) return;
    const { licenseKeyToActivate } = await restoreBackup(pending.data);
    toast.success("Đã khôi phục dữ liệu");
    setPending(null);
    // File sao lưu từ máy Pro → kích hoạt luôn máy này bằng mã trong file (server kiểm tra giới hạn thiết bị).
    if (licenseKeyToActivate) {
      try {
        const r = await activateLicenseOnThisDevice(licenseKeyToActivate);
        toast.success(`Đã kích hoạt Pro trên máy này (${r.devicesUsed}/${r.maxDevices} thiết bị)`);
      } catch (e) {
        toast.error("Chưa kích hoạt được Pro trên máy này", {
          description: `${(e as Error).message}. Vào Cài đặt → "Tôi đã có mã kích hoạt" để thử lại.`,
        });
      }
    }
  }

  return (
    <AppShell title="Sao lưu dữ liệu">
      <div className="flex flex-col gap-4">
        <Alert>
          <ShieldCheckIcon />
          <AlertTitle>Dữ liệu nằm trên máy của bạn</AlertTitle>
          <AlertDescription>
            Máy chủ không đọc được thông tin khách thuê (bản Pro đồng bộ đã mã hoá đầu-cuối). Hãy xuất file sao lưu mỗi tháng và gửi vào Zalo &ldquo;Cloud của tôi&rdquo; phòng khi mất máy.
          </AlertDescription>
        </Alert>

        <Card>
          <CardHeader>
            <CardTitle>Xuất dữ liệu</CardTitle>
            <CardDescription>Toàn bộ phòng và lịch sử phiếu thu</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <ExportOption
              icon={<FileSpreadsheetIcon className="size-6 text-status-paid" />}
              title="Excel (.xlsx)"
              description="Xem, in, lọc theo tháng, gửi kế toán. Cũng dùng để khôi phục được."
              loading={exporting === "excel"}
              disabled={!!exporting}
              onClick={() => onExport("excel")}
            />
            <ExportOption
              icon={<FileJsonIcon className="size-6 text-primary" />}
              title="File sao lưu (.json)"
              description="Dùng để khôi phục dữ liệu khi đổi máy. Gồm cả cài đặt."
              loading={exporting === "json"}
              disabled={!!exporting}
              onClick={() => onExport("json")}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Khôi phục từ file</CardTitle>
            <CardDescription>Chọn file sao lưu (.json) hoặc file Excel (.xlsx) đã xuất trước đó. Dữ liệu hiện tại trên máy sẽ bị thay thế; trạng thái Pro của máy được giữ nguyên.</CardDescription>
          </CardHeader>
          <CardContent>
            <input ref={fileRef} type="file" accept="application/json,.json,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={onPickFile} />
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
                (pending.exact
                  ? `Bản sao lưu lúc ${formatDateTime(pending.data.exportedAt)}: `
                  : "Đọc từ bảng Excel: ") +
                  `${pending.data.houses.length} nhà, ${pending.data.rooms.length} phòng, ${pending.data.invoices.length} phiếu thu. Toàn bộ dữ liệu hiện tại sẽ bị ghi đè.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {pending && pending.warnings.length > 0 && (
            <Alert>
              <TriangleAlertIcon />
              <AlertTitle>Cần lưu ý</AlertTitle>
              <AlertDescription>
                <ul className="list-disc pl-4">
                  {pending.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}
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

function ExportOption(props: {
  icon: React.ReactNode;
  title: string;
  description: string;
  loading: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      disabled={props.disabled}
      className="flex min-h-16 w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors active:bg-muted disabled:opacity-60"
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-muted">{props.icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{props.title}</span>
        <span className="block text-sm text-muted-foreground">{props.description}</span>
      </span>
      {props.loading && <Spinner />}
    </button>
  );
}
