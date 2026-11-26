import { Suspense } from "react";
import { LapakDashboardPage } from "@/src/features/lapak/dashboard/LapakDashboardPage";

// useSearchParams di dalam LapakDashboardPage butuh Suspense saat prerender (cacheComponents).
export default function LapakIndexPage() {
  return (
    <Suspense fallback={<p className="pt-6 text-sm text-text-muted">Memuat Lapak…</p>}>
      <LapakDashboardPage />
    </Suspense>
  );
}
