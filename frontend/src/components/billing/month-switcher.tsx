"use client";

import { useState } from "react";
import { CalendarDaysIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { currentBillingMonth, formatMonth, shiftMonth } from "@/lib/format";

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const toKey = (year: number, month: number) => `${year}-${String(month).padStart(2, "0")}`;

/** Chuyển tháng bằng mũi tên, hoặc chạm vào giữa để chọn nhanh tháng/năm bất kỳ. */
export function MonthSwitcher({ value, onChange }: { value: string; onChange: (m: string) => void }) {
  const today = currentBillingMonth();
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() => Number(value.slice(0, 4)));

  function pick(key: string) {
    onChange(key);
    setOpen(false);
  }

  return (
    <div className="flex items-center justify-between rounded-2xl border bg-card p-1 shadow-sm">
      <Button variant="ghost" size="icon" aria-label="Tháng trước" onClick={() => onChange(shiftMonth(value, -1))}>
        <ChevronLeftIcon className="size-5" />
      </Button>

      <Popover
        open={open}
        onOpenChange={(o) => {
          if (o) setViewYear(Number(value.slice(0, 4))); // mở ra luôn ở năm đang xem
          setOpen(o);
        }}
      >
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label="Chọn tháng"
            className="flex h-12 flex-col items-center justify-center rounded-xl px-4 transition-colors active:bg-muted"
          >
            <span className="flex items-center gap-1.5 text-base font-bold">
              <CalendarDaysIcon className="size-4 text-primary" />
              Tháng {formatMonth(value)}
              <ChevronDownIcon className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} />
            </span>
            {value !== today && <span className="text-xs text-primary">Đang xem tháng khác</span>}
          </button>
        </PopoverTrigger>

        <PopoverContent align="center" className="w-[min(20rem,calc(100vw-2rem))] p-3">
          <div className="mb-2 flex items-center justify-between">
            <Button variant="ghost" size="icon" aria-label="Năm trước" onClick={() => setViewYear((y) => y - 1)}>
              <ChevronLeftIcon className="size-5" />
            </Button>
            <span className="text-lg font-bold tabular-nums">Năm {viewYear}</span>
            <Button variant="ghost" size="icon" aria-label="Năm sau" onClick={() => setViewYear((y) => y + 1)}>
              <ChevronRightIcon className="size-5" />
            </Button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {MONTHS.map((m) => {
              const key = toKey(viewYear, m);
              const selected = key === value;
              const isToday = key === today;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => pick(key)}
                  aria-pressed={selected}
                  className={cn(
                    "h-12 rounded-xl text-sm font-medium transition-colors active:scale-95",
                    selected
                      ? "bg-primary text-primary-foreground shadow-sm shadow-primary/30"
                      : isToday
                        ? "border-2 border-primary/40 text-primary"
                        : "hover:bg-muted",
                  )}
                >
                  Tháng {m}
                </button>
              );
            })}
          </div>

          <Button variant="outline" className="mt-3 w-full" disabled={value === today} onClick={() => pick(today)}>
            Về tháng hiện tại
          </Button>
        </PopoverContent>
      </Popover>

      <Button variant="ghost" size="icon" aria-label="Tháng sau" onClick={() => onChange(shiftMonth(value, 1))}>
        <ChevronRightIcon className="size-5" />
      </Button>
    </div>
  );
}
