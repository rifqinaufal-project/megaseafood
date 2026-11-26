import { Suspense } from "react";
import { LapakReportPage } from "@/src/features/lapak/laporan/LapakReportPage";

// useSearchParams di dalam LapakReportPage butuh Suspense saat prerender (cacheComponents).
export default function LapakLaporanPage() {
  return (
    <Suspense fallback={<p className="pt-6 text-sm text-text-muted">Memuat laporan…</p>}>
      <LapakReportPage />
    </Suspense>
  );
}
