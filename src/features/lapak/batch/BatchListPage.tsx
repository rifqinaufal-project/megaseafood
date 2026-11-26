"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Edit2, Plus, Trash2 } from "lucide-react";
import { today, formatRupiah } from "@/src/domain/business-state";
import { dayLabel, isDateParam, LAPAK_PERIODS, parsePeriodParam, PERIOD_LABELS, periodLabel, periodRange, stepPeriodAnchor, type LapakPeriod } from "@/src/domain/lapak-periods";
import { batchDisplayName, batchesInPeriod, batchListTotals, commissionTotalForBatch, expenseTotalForBatch } from "@/src/domain/lapak-totals";
import { useBusiness } from "@/src/shell/business-provider";
import { BatchFormDialog, type BatchFormTarget } from "@/src/features/lapak/batch/BatchFormDialog";
import { Button } from "@/src/ui/Button";
import { Confirm } from "@/src/ui/Confirm";
import { DataTable, type DataColumn } from "@/src/ui/DataTable";
import { EmptyState } from "@/src/ui/EmptyState";
import { IconButton } from "@/src/ui/IconButton";
import { PeriodControl } from "@/src/ui/PeriodControl";
import { MetricStrip } from "@/src/ui/MetricStrip";
import { useToast } from "@/src/ui/toast";

const BATCH_PATH = "/lapak/batch";

// Format rupiah untuk seluruh halaman Lapak. Nilai negatif tetap bertanda minus.
const rp = (value: number) => `Rp ${formatRupiah(value)}`;

type BatchRow = {
  id: string;
  batchNumber: string;
  startDate: string;
  notes: string;
  name: string;
  revenue: number;
  cost: number;
  profit: number;
};

// Halaman daftar batch Lapak. Periode dan tanggal dibaca dari URL (?periode=&tanggal=)
// agar tautan bisa dibagikan dan tombol back bekerja.
export function BatchListPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { state, actions, hydrated, loadError } = useBusiness();
  const { notify } = useToast();

  const period = parsePeriodParam(searchParams.get("periode"));
  const tanggal = searchParams.get("tanggal");
  const anchor = isDateParam(tanggal) ? tanggal : today();
  const range = periodRange(period, anchor);

  // form: null = tertutup; target null = mode buat baru.
  const [form, setForm] = useState<{ target: BatchFormTarget | null } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BatchRow | null>(null);

  // Mengubah periode atau tanggal lewat URL, tanpa menambah riwayat browser.
  const setQuery = (next: { periode?: LapakPeriod; tanggal?: string }) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next.periode) params.set("periode", next.periode);
    if (next.tanggal) params.set("tanggal", next.tanggal);
    const query = params.toString();
    router.replace(query ? `${BATCH_PATH}?${query}` : BATCH_PATH, { scroll: false });
  };

  if (loadError) return <p className="text-sm text-danger">Data batch gagal dimuat. {loadError}</p>;
  if (!hydrated) return <p className="text-sm text-text-muted">Memuat batch…</p>;

  const rows: BatchRow[] = batchesInPeriod(state.batches, range).map((batch) => {
    const revenue = commissionTotalForBatch(state.commissions, batch);
    const cost = expenseTotalForBatch(state.lapakExpenses, batch);
    return {
      id: batch.id,
      batchNumber: batch.batchNumber,
      startDate: batch.startDate,
      notes: batch.notes,
      name: batchDisplayName(batch.notes),
      revenue,
      cost,
      profit: revenue - cost,
    };
  });
  const totals = batchListTotals(rows);

  const columns: DataColumn<BatchRow>[] = [
    {
      key: "batch",
      header: "Batch",
      render: (row) => (
        <div className="flex min-w-0 flex-col">
          <span className="font-medium">{row.batchNumber}</span>
          <span className="truncate text-xs text-text-muted">{row.name}</span>
        </div>
      ),
    },
    { key: "startDate", header: "Tanggal mulai", render: (row) => dayLabel(row.startDate) },
    { key: "revenue", header: "Pendapatan", align: "right", render: (row) => rp(row.revenue) },
    { key: "cost", header: "Biaya", align: "right", render: (row) => rp(row.cost) },
    {
      key: "profit",
      header: "Profit",
      align: "right",
      render: (row) => <span className={row.profit < 0 ? "text-danger" : "text-success"}>{rp(row.profit)}</span>,
    },
    {
      key: "actions",
      header: "Aksi",
      align: "right",
      render: (row) => (
        <span className="inline-flex gap-1">
          <IconButton
            label={`Edit ${row.batchNumber}`}
            variant="ghost"
            onClick={() => setForm({ target: { id: row.id, startDate: row.startDate, notes: row.notes } })}
          >
            <Edit2 size={16} strokeWidth={1.75} aria-hidden />
          </IconButton>
          <IconButton label={`Hapus ${row.batchNumber}`} variant="ghost" onClick={() => setDeleteTarget(row)}>
            <Trash2 size={16} strokeWidth={1.75} aria-hidden />
          </IconButton>
        </span>
      ),
    },
  ];

  const periodOptions = LAPAK_PERIODS.map((value) => ({ value, label: PERIOD_LABELS[value] }));

  return (
    <div className="flex flex-col gap-8 pt-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-sm text-text-muted">Lapak</p>
          <h1 className="text-[28px] font-semibold tracking-tight">Batch</h1>
        </div>
        <Button onClick={() => setForm({ target: null })}>
          <Plus size={16} strokeWidth={1.75} aria-hidden /> Buat batch
        </Button>
      </header>

      <PeriodControl
        value={period}
        options={periodOptions}
        onChange={(value) => setQuery({ periode: value })}
        rangeLabel={periodLabel(period, anchor)}
        navigable={period !== "Semua"}
        onPrevious={() => setQuery({ tanggal: stepPeriodAnchor(period, anchor, -1) })}
        onNext={() => setQuery({ tanggal: stepPeriodAnchor(period, anchor, 1) })}
        onToday={() => setQuery({ tanggal: today() })}
      />

      <MetricStrip
        items={[
          { label: "Batch", value: totals.count },
          { label: "Pendapatan", value: rp(totals.revenue) },
          { label: "Biaya", value: rp(totals.cost) },
          { label: "Profit", value: rp(totals.profit), tone: totals.profit < 0 ? "danger" : "success" },
        ]}
      />

      <DataTable
        caption="Daftar batch Lapak"
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        empty={
          <EmptyState
            title={period === "Semua" ? "Belum ada batch" : "Tidak ada batch pada periode ini"}
            description="Buat batch untuk mulai mencatat komisi dan pengeluaran."
            action={
              <Button size="sm" onClick={() => setForm({ target: null })}>
                Buat batch
              </Button>
            }
          />
        }
        footer={
          rows.length > 0
            ? {
                label: `Total ${totals.count} batch`,
                values: { revenue: rp(totals.revenue), cost: rp(totals.cost), profit: rp(totals.profit) },
              }
            : undefined
        }
      />

      {form && <BatchFormDialog target={form.target} onClose={() => setForm(null)} />}

      <Confirm
        open={deleteTarget !== null}
        title={`Hapus ${deleteTarget?.batchNumber ?? "batch"}?`}
        description="Komisi dan pengeluaran yang terkait dengan batch ini ikut terhapus."
        confirmLabel="Hapus batch"
        tone="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          const result = actions.deleteBatch(deleteTarget.id);
          notify(result.message, result.ok ? "success" : "error");
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
