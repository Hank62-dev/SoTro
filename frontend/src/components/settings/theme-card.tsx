"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { MonitorSmartphoneIcon, MoonIcon, SunIcon, type LucideIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const OPTIONS: { value: string; label: string; icon: LucideIcon }[] = [
  { value: "light", label: "Sáng", icon: SunIcon },
  { value: "dark", label: "Tối", icon: MoonIcon },
  { value: "system", label: "Theo máy", icon: MonitorSmartphoneIcon },
];

const noop = () => () => {};

/** Chọn giao diện sáng/tối (lưu trên máy này). Ảnh phiếu thu gửi khách luôn nền sáng. */
export function ThemeCard() {
  const { theme, setTheme } = useTheme();
  // Theme chỉ biết được ở trình duyệt → chưa mount thì không đánh dấu lựa chọn nào (tránh lệch hydrate).
  const mounted = useSyncExternalStore(noop, () => true, () => false);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Giao diện</CardTitle>
      </CardHeader>
      <CardContent>
        <div role="radiogroup" aria-label="Giao diện" className="grid grid-cols-3 gap-2">
          {OPTIONS.map(({ value, label, icon: Icon }) => {
            const active = mounted && theme === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setTheme(value)}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-1 rounded-xl border text-sm font-medium text-muted-foreground transition-colors",
                  active && "border-primary bg-primary/10 font-semibold text-primary",
                )}
              >
                <Icon className="size-5" />
                {label}
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
