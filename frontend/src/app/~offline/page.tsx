import { WifiOffIcon } from "lucide-react";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

export const metadata = { title: "Mất kết nối" };

export default function OfflinePage() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <WifiOffIcon />
          </EmptyMedia>
          <EmptyTitle>Đang mất kết nối mạng</EmptyTitle>
          <EmptyDescription>Trang này chưa được lưu sẵn. Hãy quay lại trang chính — dữ liệu phòng vẫn nằm trên máy bạn.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </main>
  );
}
