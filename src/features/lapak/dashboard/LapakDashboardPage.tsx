"use client";

import { useRouter } from "next/navigation";
import { formatRupiah, today } from "@/src/domain/business-state";
import { dayLabel, LAPAK_PERIODS, PERIOD_LABELS, periodLabel, stepPeriodAnchor } from "@/src/domain/lapak-periods";
import { batchDisplayName } from "@/src/domain/lapak-totals";
import { lapakOverview } from "@/src/domain/lapak-overview";
import { useBusiness } from "@/src/shell/business-provider";
import { usePeriodQuery } from "@/src/features/lapak/use-period-query";
import { Button } from "@/src/ui/Button";
import { DataTable, type DataColumn } from "@/src/ui/DataTable";
import { EmptyState } from "@/src/ui/EmptyState";
import { MetricStrip } from "@/src/ui/MetricStrip";
import { PeriodControl } from "@/src/ui/PeriodControl";

const rp = (value: number) => `Rp ${formatRupiah(value)}`;

type RecentBatch = ReturnType<typeof lapakOverview>["recentBatches"][number];

// Ringkasan Lapak untuk satu periode. Semua angka datang dari lapakOverview di domain.
export function LapakDashboardPage() {
  const router = useRouter();
  const { state, hydrated, loadError } = useBusiness();
  const { period, anchor, range, setQuery } = usePeriodQuery();

  if (loadError) return <p className="text-sm text-danger">Data Lapak gagal dimuat. {loadError}</p>;
  if (!hydrated) return <p className="text-sm text-text-muted">Memuat Lapak…</p>;

  const overview = lapakOverview(state, range);
  const { batchTotals } = overview;

  const columns: DataColumn<RecentBatch>[] = [
    { key: "batch", header: "Batch", render: (row) => <span className="font-medium">{batchDisplayName(row.notes)}</span> },
    { key: "date", header: "Mulai", render: (row) => dayLabel(row.startDate) },
    { key: "revenue", header: "Komisi", align: "right", render: (row) => rp(row.revenue) },
    { key: "cost", header: "Pengeluaran", align: "right", render: (row) => rp(row.cost) },
    { key: "profit", header: "Profit", align: "right", render: (row) => rp(row.revenue - row.cost) },
  ];

  return (
    <div className="flex flex-col gap-8 pt-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-sm text-text-muted">Lapak</p>
          <h1 className="text-[28px] font-semibold tracking-tight">Dashboard</h1>
        </div>
        <Button size="sm" variant="secondary" onClick={() => router.push("/lapak/batch")}>
          Semua batch
        </Button>
      </header>

      <PeriodControl
        value={period}
        options={LAPAK_PERIODS.map((value) => ({ value, label: PERIOD_LABELS[value] }))}
        onChange={(value) => setQuery({ periode: value })}
        rangeLabel={periodLabel(period, anchor)}
        navigable={period !== "Semua"}
        onPrevious={() => setQuery({ tanggal: stepPeriodAnchor(period, anchor, -1) })}
        onNext={() => setQuery({ tanggal: stepPeriodAnchor(period, anchor, 1) })}
        onToday={() => setQuery({ tanggal: today() })}
      />

      <MetricStrip
        items={[
          { label: "Pendapatan", value: rp(overview.revenue) },
          { label: "Pengeluaran", value: rp(overview.expense) },
          { label: "Profit", value: rp(overview.profit), tone: overview.profit < 0 ? "danger" : "success" },
          { label: "Sisa pengadaan", value: rp(overview.outstandingSourcing), tone: overview.outstandingSourcing > 0 ? "warning" : "default" },
        ]}
      />

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Batch terbaru</h2>
        <DataTable
          caption="Batch terbaru pada periode ini"
          columns={columns}
          rows={overview.recentBatches}
          rowKey={(row) => row.id}
          onRowClick={(row) => router.push(`/lapak/batch/${encodeURIComponent(row.id)}`)}
          empty={
            <EmptyState
              title={batchTotals.count === 0 && period !== "Semua" ? "Belum ada batch pada periode ini" : "Belum ada batch"}
              description="Batch baru muncul di sini setelah dibuat di halaman Batch."
            />
          }
          footer={batchTotals.count > 0 ? { label: `${batchTotals.count} batch pada periode ini`, values: { revenue: rp(batchTotals.revenue), cost: rp(batchTotals.cost), profit: rp(batchTotals.profit) } } : undefined}
        />
      </section>
    </div>
  );
}
