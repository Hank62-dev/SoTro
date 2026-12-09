"use client";

import { useState } from "react";
import { CheckIcon, ChevronsUpDownIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { useBanks } from "@/hooks/use-banks";
import { cn } from "@/lib/utils";
import type { Bank } from "@/types";

interface Props {
  id?: string;
  value: string;
  onChange: (bank: Bank) => void;
  invalid?: boolean;
}

/** Chọn ngân hàng — danh sách lấy từ API VietQR, gõ để tìm theo tên viết tắt/tên đầy đủ. */
export function BankCombobox({ id, value, onChange, invalid }: Props) {
  const { banks, error, loading } = useBanks();
  const [open, setOpen] = useState(false);
  const selected = banks?.find((b) => b.bin === value);

  if (loading) return <Skeleton className="h-12 w-full rounded-lg" />;
  if (error) return <p className="text-sm text-destructive">{error}</p>;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={invalid}
          className="w-full justify-between px-3 font-normal"
        >
          {selected ? (
            <span className="flex min-w-0 items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={selected.logo} alt="" className="h-6 w-12 shrink-0 object-contain" />
              <span className="truncate">{selected.shortName}</span>
            </span>
          ) : (
            <span className="text-muted-foreground">Chọn ngân hàng</span>
          )}
          <ChevronsUpDownIcon className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
        <Command
          filter={(itemValue, search) => {
            // Ưu tiên tên viết tắt bắt đầu bằng từ khoá ("MB" → MBBank trước Vietcombank)
            const v = itemValue.toLowerCase();
            const q = search.toLowerCase().trim();
            if (v.startsWith(q)) return 1;
            if (v.split(" ").some((w) => w.startsWith(q))) return 0.6;
            return v.includes(q) ? 0.2 : 0;
          }}
        >
          <CommandInput placeholder="Tìm: MB, Vietcombank, TPBank..." className="h-12" />
          <CommandList className="max-h-72">
            <CommandEmpty>Không tìm thấy ngân hàng</CommandEmpty>
            <CommandGroup>
              {banks!.map((b) => (
                <CommandItem
                  key={b.bin}
                  value={`${b.shortName} ${b.code} ${b.name}`}
                  onSelect={() => {
                    onChange(b);
                    setOpen(false);
                  }}
                  className="min-h-12"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={b.logo} alt="" loading="lazy" className="h-6 w-12 shrink-0 object-contain" />
                  <div className="min-w-0">
                    <div className="font-medium">{b.shortName}</div>
                    <div className="truncate text-xs text-muted-foreground">{b.name}</div>
                  </div>
                  <CheckIcon className={cn("ml-auto", b.bin === value ? "opacity-100" : "opacity-0")} />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
