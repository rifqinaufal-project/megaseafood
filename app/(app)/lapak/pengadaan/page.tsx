import { Suspense } from "react";
import { PengadaanPage } from "@/src/features/lapak/pengadaan/PengadaanPage";

// useSearchParams di dalam PengadaanPage butuh Suspense saat prerender (cacheComponents).
export default function LapakPengadaanPage() {
  return (
    <Suspense fallback={<p className="pt-6 text-sm text-text-muted">Memuat pengadaan…</p>}>
      <PengadaanPage />
    </Suspense>
  );
}
