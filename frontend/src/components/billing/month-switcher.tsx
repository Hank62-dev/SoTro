"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { currentBillingMonth, formatMonth, shiftMonth } from "@/lib/format";

export function MonthSwitcher({ value, onChange }: { value: string; onChange: (m: string) => void }) {
  const isCurrent = value === currentBillingMonth();
  return (
    <div className="flex items-center justify-between rounded-2xl border bg-card p-1 shadow-sm">
      <Button variant="ghost" size="icon" aria-label="Tháng trước" onClick={() => onChange(shiftMonth(value, -1))}>
        <ChevronLeftIcon className="size-5" />
      </Button>
      <button type="button" className="flex flex-col items-center" onClick={() => onChange(currentBillingMonth())}>
        <span className="text-base font-bold">Tháng {formatMonth(value)}</span>
        {!isCurrent && <span className="text-xs text-primary">Về tháng này</span>}
      </button>
      <Button variant="ghost" size="icon" aria-label="Tháng sau" onClick={() => onChange(shiftMonth(value, 1))}>
        <ChevronRightIcon className="size-5" />
      </Button>
    </div>
  );
}
