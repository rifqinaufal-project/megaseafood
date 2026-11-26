import { Suspense } from "react";
import { BatchDetailPage } from "@/src/features/lapak/batch/BatchDetailPage";

// useSearchParams di dalam BatchDetailPage butuh Suspense saat prerender (cacheComponents).
export default async function LapakBatchDetailPage({ params }: { params: Promise<{ batchId: string }> }) {
  const { batchId } = await params;
  return (
    <Suspense fallback={<p className="pt-6 text-sm text-text-muted">Memuat batch…</p>}>
      <BatchDetailPage batchId={batchId} />
    </Suspense>
  );
}
