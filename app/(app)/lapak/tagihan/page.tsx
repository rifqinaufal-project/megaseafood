import { Suspense } from "react";
import { TagihanPage } from "@/src/features/lapak/tagihan/TagihanPage";

// useSearchParams di dalam TagihanPage butuh Suspense saat prerender (cacheComponents).
export default function LapakTagihanPage() {
  return (
    <Suspense fallback={<p className="pt-6 text-sm text-text-muted">Memuat tagihan…</p>}>
      <TagihanPage />
    </Suspense>
  );
}
