import { Suspense } from "react";
import { BatchListPage } from "@/src/features/lapak/batch/BatchListPage";

// useSearchParams di dalam BatchListPage butuh Suspense saat prerender (cacheComponents).
export default function LapakBatchPage() {
  return (
    <Suspense fallback={<p className="pt-6 text-sm text-text-muted">Memuat batch…</p>}>
      <BatchListPage />
    </Suspense>
  );
}
