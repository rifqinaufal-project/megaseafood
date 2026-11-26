"use client";

import { useState } from "react";
import { Edit2, Plus, Trash2, Wallet } from "lucide-react";
import { formatRupiah, today, type BusinessState } from "@/src/domain/business-state";
import { dayLabel, LAPAK_PERIODS, PERIOD_LABELS, periodLabel, stepPeriodAnchor, inRange } from "@/src/domain/lapak-periods";
import { sourcingOutstanding, sourcingTotals } from "@/src/domain/sourcing";
import { sortSourcings, sourcingPaymentStatus, type SourcingPaymentStatus } from "@/src/domain/sourcing-form";
import { useBusiness } from "@/src/shell/business-provider";
import { usePeriodQuery } from "@/src/features/lapak/use-period-query";
import { PengadaanFormDialog, type PengadaanTarget } from "@/src/features/lapak/pengadaan/PengadaanFormDialog";
import { PengadaanPaymentDialog } from "@/src/features/lapak/pengadaan/PengadaanPaymentDialog";
import { Badge, type BadgeTone } from "@/src/ui/Badge";
import { Button } from "@/src/ui/Button";
import { Confirm } from "@/src/ui/Confirm";
import { DataTable, type DataColumn } from "@/src/ui/DataTable";
import { EmptyState } from "@/src/ui/EmptyState";
import { IconButton } from "@/src/ui/IconButton";
import { MetricStrip } from "@/src/ui/MetricStrip";
import { PeriodControl } from "@/src/ui/PeriodControl";
import { useToast } from "@/src/ui/toast";

const rp = (value: number) => `Rp ${formatRupiah(value)}`;

const STATUS_LABEL: Record<SourcingPaymentStatus, string> = { lunas: "Lunas", sebagian: "Sebagian", belum: "Belum bayar" };
const STATUS_TONE: Record<SourcingPaymentStatus, BadgeTone> = { lunas: "success", sebagian: "warning", belum: "danger" };

type Item = BusinessState["sourcings"][number];

// Halaman Pengadaan & Bengkelan. Terpisah dari perhitungan profit Lapak (PLAN).
// Periode di URL. Pembayaran 3 tahap dibuka lewat tombol per baris, bukan di tabel.
export function PengadaanPage() {
  const { state, actions, hydrated, loadError } = useBusiness();
  const { notify } = useToast();
  const { period, anchor, range, setQuery } = usePeriodQuery();

  const [form, setForm] = useState<{ target: PengadaanTarget | null } | null>(null);
  const [paying, setPaying] = useState<Item | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Item | null>(null);

  if (loadError) return <p className="text-sm text-danger">Data pengadaan gagal dimuat. {loadError}</p>;
  if (!hydrated) return <p className="text-sm text-text-muted">Memuat pengadaan…</p>;

  const rows = sortSourcings(state.sourcings.filter((item) => inRange(item.date, range)));
  const totals = sourcingTotals(rows);
  const paymentLive = paying ? state.sourcings.find((item) => item.id === paying.id) ?? null : null;

  const columns: DataColumn<Item>[] = [
    { key: "date", header: "Tanggal", render: (row) => dayLabel(row.date) },
    {
      key: "source",
      header: "Sumber",
      render: (row) => <Badge tone="neutral">{row.sourceType === "SUPPLIER" ? "Supplier" : "Bengkelan"}</Badge>,
    },
    {
      key: "name",
      header: "Nama",
      render: (row) => (
        <div className="flex min-w-0 flex-col">
          <span className="font-medium">{row.name}</span>
          <span className="truncate text-xs text-text-muted">{row.type}</span>
        </div>
      ),
    },
    { key: "weight", header: "Bobot", align: "right", render: (row) => `${row.weight} ${row.unit}` },
    { key: "total", header: "Total", align: "right", render: (row) => rp(row.total) },
    { key: "outstanding", header: "Sisa", align: "right", render: (row) => rp(sourcingOutstanding(row)) },
    {
      key: "status",
      header: "Status",
      render: (row) => {
        const status = sourcingPaymentStatus(row);
        return <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>;
      },
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (row) => (
        <span className="inline-flex gap-1">
          <IconButton label={`Bayar ${row.name}`} variant="ghost" onClick={() => setPaying(row)}>
            <Wallet size={16} strokeWidth={1.75} aria-hidden />
          </IconButton>
          <IconButton label={`Edit ${row.name}`} variant="ghost" onClick={() => setForm({ target: { id: row.id } })}>
            <Edit2 size={16} strokeWidth={1.75} aria-hidden />
          </IconButton>
          <IconButton label={`Hapus ${row.name}`} variant="ghost" onClick={() => setDeleteTarget(row)}>
            <Trash2 size={16} strokeWidth={1.75} aria-hidden />
          </IconButton>
        </span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-8 pt-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-sm text-text-muted">Lapak</p>
          <h1 className="text-[28px] font-semibold tracking-tight">Pengadaan</h1>
        </div>
        <Button onClick={() => setForm({ target: null })}>
          <Plus size={16} strokeWidth={1.75} aria-hidden /> Tambah pengadaan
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
          { label: "Total pengadaan", value: rp(totals.total) },
          { label: "Sudah dibayar", value: rp(totals.paid), tone: "success" },
          { label: "Sisa", value: rp(totals.outstanding), tone: totals.outstanding > 0 ? "warning" : "default" },
          { label: "Catatan", value: rows.length },
        ]}
      />

      <DataTable
        caption="Daftar pengadaan dan bengkelan"
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        empty={
          <EmptyState
            title={period === "Semua" ? "Belum ada pengadaan" : "Tidak ada pengadaan pada periode ini"}
            description="Catat pembelian dari supplier atau bengkelan."
            action={
              <Button size="sm" onClick={() => setForm({ target: null })}>
                Tambah pengadaan
              </Button>
            }
          />
        }
        footer={
          rows.length
            ? { label: `Total ${rows.length} catatan`, values: { total: rp(totals.total), outstanding: rp(totals.outstanding) } }
            : undefined
        }
      />

      {form && <PengadaanFormDialog target={form.target} onClose={() => setForm(null)} />}

      {paymentLive && <PengadaanPaymentDialog item={paymentLive} onClose={() => setPaying(null)} />}

      <Confirm
        open={deleteTarget !== null}
        title={`Hapus ${deleteTarget?.name ?? "pengadaan"}?`}
        description="Catatan pengadaan ini dan pembayarannya akan dihapus."
        confirmLabel="Hapus"
        tone="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          const result = actions.deleteSourcing(deleteTarget.id);
          notify(result.message, result.ok ? "success" : "error");
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
