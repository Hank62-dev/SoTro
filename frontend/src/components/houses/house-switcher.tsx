"use client";

import { CheckIcon, ChevronsUpDownIcon, CrownIcon, PlusIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useHouses } from "@/hooks/use-app-data";
import { setActiveHouse } from "@/lib/repo";
import type { House } from "@/types";

/** Tên nhà đang xem trên header; chạm để đổi nhà hoặc thêm nhà mới. */
export function HouseSwitcher({ active, locked, onAddHouse }: { active: House; locked: boolean; onAddHouse: () => void }) {
  const houses = useHouses() ?? [];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="-ml-1 flex min-w-0 items-center gap-1 rounded-lg px-1 py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <h1 className="truncate text-lg font-bold">{active.houseName}</h1>
        <ChevronsUpDownIcon className="size-4 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel className="text-xs text-muted-foreground">Nhà trọ của bạn</DropdownMenuLabel>
        {houses.map((h) => (
          <DropdownMenuItem key={h.id} className="h-11 text-base" onSelect={() => void setActiveHouse(h.id)}>
            <span className="truncate">{h.houseName}</span>
            {h.id === active.id && <CheckIcon className="ml-auto text-primary" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem className="h-11 text-base" onSelect={onAddHouse}>
          <PlusIcon /> Thêm nhà trọ
          {locked && <CrownIcon className="ml-auto text-status-unpaid" />}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
