import Image from "next/image";
import { cn } from "@/lib/utils";

/** Logo: ngôi nhà + sổ ghi chép (nhà trọ · ghi sổ · đã thu). Nguồn: public/logo.png (nền trong suốt) */
export function Logo({ size = 32, className }: { size?: number; className?: string }) {
  return <Image src="/logo.png" alt="" width={size} height={size} priority className={cn("shrink-0", className)} />;
}
