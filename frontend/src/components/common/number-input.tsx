"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { formatNumber, parseDigits } from "@/lib/format";

type Props = Omit<React.ComponentProps<typeof Input>, "value" | "onChange" | "type" | "inputMode"> & {
  value: number | null | undefined;
  onValueChange: (value: number | null) => void;
};

/** Ô nhập số nguyên: bật bàn phím số trên điện thoại, hiển thị phân cách hàng nghìn (3.000.000). */
export function NumberInput({ value, onValueChange, ...props }: Props) {
  return (
    <Input
      {...props}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={value == null ? "" : formatNumber(value)}
      onChange={(e) => onValueChange(parseDigits(e.target.value))}
      onFocus={(e) => {
        e.currentTarget.select();
        props.onFocus?.(e);
      }}
    />
  );
}
