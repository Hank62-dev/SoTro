"use client";

import { useEffect, useState } from "react";
import { getBanks } from "@/lib/banks";
import type { Bank } from "@/types";

export function useBanks() {
  const [banks, setBanks] = useState<Bank[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getBanks()
      .then((b) => alive && setBanks(b))
      .catch(() => alive && setError("Không tải được danh sách ngân hàng. Kiểm tra kết nối mạng."));
    return () => {
      alive = false;
    };
  }, []);

  return { banks, error, loading: banks === null && error === null };
}
