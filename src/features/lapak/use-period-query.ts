"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { today } from "@/src/domain/business-state";
import { isDateParam, parsePeriodParam, periodRange, type LapakPeriod } from "@/src/domain/lapak-periods";

// Periode Lapak di URL (?periode=&tanggal=). Dipakai halaman yang punya filter periode.
// Perubahan memakai replace, jadi tidak menambah riwayat browser.
export function usePeriodQuery() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const period = parsePeriodParam(searchParams.get("periode"));
  const tanggal = searchParams.get("tanggal");
  const anchor = isDateParam(tanggal) ? tanggal : today();
  const range = periodRange(period, anchor);

  const setQuery = (next: { periode?: LapakPeriod; tanggal?: string }) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next.periode) params.set("periode", next.periode);
    if (next.tanggal) params.set("tanggal", next.tanggal);
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  return { period, anchor, range, setQuery };
}
