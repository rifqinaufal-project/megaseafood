"use client";

import { formatRupiah, today } from "@/src/domain/business-state";
import { LAPAK_PERIODS, PERIOD_LABELS, monthLabel, periodLabel, stepPeriodAnchor } from "@/src/domain/lapak-periods";
import { lapakMonthlyReport, lapakReportTotals, type LapakMonthRow } from "@/src/domain/lapak-report";
import { useBusiness } from "@/src/shell/business-provider";
import { usePeriodQuery } from "@/src/features/lapak/use-period-query";
import { DataTable, type DataColumn } from "@/src/ui/DataTable";
import { EmptyState } from "@/src/ui/EmptyState";
import { MetricStrip } from "@/src/ui/MetricStrip";
import { PeriodControl } from "@/src/ui/PeriodControl";

const rp = (value: number) => `Rp ${formatRupiah(value)}`;

// Laporan Lapak per bulan dalam periode. Semua angka dari lapakMonthlyReport di domain.
export function LapakReportPage() {
  const { state, hydrated, loadError } = useBusiness();
  const { period, anchor, range, setQuery } = usePeriodQuery();

  if (loadError) return <p className="text-sm text-danger">Data laporan gagal dimuat. {loadError}</p>;
  if (!hydrated) return <p className="text-sm text-text-muted">Memuat laporan…</p>;

  const rows = lapakMonthlyReport(state, range);
  const totals = lapakReportTotals(rows);

  const columns: DataColumn<LapakMonthRow>[] = [
    { key: "month", header: "Bulan", render: (row) => <span className="font-medium">{monthLabel(row.key)}</span> },
    { key: "commission", header: "Komisi", align: "right", render: (row) => rp(row.commission) },
    { key: "sales", header: "Penjualan kredit", align: "right", render: (row) => rp(row.sales) },
    { key: "expense", header: "Pengeluaran", align: "right", render: (row) => rp(row.expense) },
    { key: "profit", header: "Profit", align: "right", render: (row) => <span className={row.profit < 0 ? "text-danger" : ""}>{rp(row.profit)}</span> },
  ];

  return (
    <div className="flex flex-col gap-8 pt-6">
      <header className="flex flex-col gap-1">
        <p className="text-sm text-text-muted">Lapak</p>
        <h1 className="text-[28px] font-semibold tracking-tight">Laporan</h1>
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
          { label: "Komisi", value: rp(totals.commission) },
          { label: "Penjualan kredit", value: rp(totals.sales) },
          { label: "Pengeluaran", value: rp(totals.expense) },
          { label: "Profit", value: rp(totals.profit), tone: totals.profit < 0 ? "danger" : "success" },
        ]}
      />

      <DataTable
        caption="Rincian Lapak per bulan"
        columns={columns}
        rows={rows}
        rowKey={(row) => row.key}
        empty={<EmptyState title="Belum ada data pada periode ini" description="Laporan terisi dari komisi, penjualan kredit, dan pengeluaran Lapak." />}
        footer={rows.length ? { label: `${rows.length} bulan`, values: { commission: rp(totals.commission), sales: rp(totals.sales), expense: rp(totals.expense), profit: rp(totals.profit) } } : undefined}
      />
    </div>
  );
}
