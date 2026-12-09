import Image from "next/image";
import { cn } from "@/lib/utils";

/** Logo: ngôi nhà + tia sét (nhà trọ · nhanh · điện nước). Nguồn: public/logo.svg */
export function Logo({ size = 32, className }: { size?: number; className?: string }) {
  return <Image src="/logo.svg" alt="" width={size} height={size} priority className={cn("shrink-0", className)} />;
}
