"use client";

import { useState } from "react";
import { Edit2, Plus, Trash2 } from "lucide-react";
import { formatRupiah, today, type LapakSale } from "@/src/domain/business-state";
import { buildLedgerGroups, ledgerMonthTotals, ledgerPeriodTotals, type LedgerGroup } from "@/src/domain/ledger";
import { groupByMonth, LAPAK_PERIODS, monthLabel, PERIOD_LABELS, periodLabel, stepPeriodAnchor, dayLabel } from "@/src/domain/lapak-periods";
import { useBusiness } from "@/src/shell/business-provider";
import { usePeriodQuery } from "@/src/features/lapak/use-period-query";
import { TagihanFormDialog, type TagihanTarget } from "@/src/features/lapak/tagihan/TagihanFormDialog";
import { Badge } from "@/src/ui/Badge";
import { Button } from "@/src/ui/Button";
import { Confirm } from "@/src/ui/Confirm";
import { DataTable, type DataColumn } from "@/src/ui/DataTable";
import { EmptyState } from "@/src/ui/EmptyState";
import { IconButton } from "@/src/ui/IconButton";
import { MetricStrip } from "@/src/ui/MetricStrip";
import { PeriodControl } from "@/src/ui/PeriodControl";
import { useToast } from "@/src/ui/toast";

const rp = (value: number) => `Rp ${formatRupiah(value)}`;

// Buku Tagihan per pelanggan. Restan adalah saldo nyata dari seluruh riwayat, sedangkan kredit dan debit mengikuti periode di URL.
// Semua angka berasal dari src/domain/ledger.ts.
export function TagihanPage() {
  const { state, actions, hydrated, loadError } = useBusiness();
  const { notify } = useToast();
  const { period, anchor, range, setQuery } = usePeriodQuery();

  const [form, setForm] = useState<{ target: TagihanTarget | null } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LapakSale | null>(null);

  if (loadError) return <p className="text-sm text-danger">Data tagihan gagal dimuat. {loadError}</p>;
  if (!hydrated) return <p className="text-sm text-text-muted">Memuat tagihan…</p>;

  const groups = buildLedgerGroups(state.lapakSales);
  const totals = ledgerPeriodTotals(groups, range);

  // Setiap pelanggan muncul di bulan transaksi terakhirnya dalam periode, dengan restan dari seluruh riwayat.
  const visible: LedgerGroup[] = groups
    .map((group) => ({ ...group, lines: group.lines.filter((line) => !range || (line.row.date >= range.from && line.row.date <= range.to)) }))
    .filter((group) => group.lines.length > 0);
  const months = groupByMonth(
    visible,
    (group) => group.lines.at(-1)?.row.date ?? "",
    (group) => group.restan,
  ).map((month) => ({ ...month, ...ledgerMonthTotals(month.items) }));

  const deleteRow = (row: LapakSale) => {
    const result = actions.deleteLapakSale(row.id);
    notify(result.message, result.ok ? "success" : "error");
    setDeleteTarget(null);
  };

  const columns = (group: LedgerGroup): DataColumn<LedgerGroup["lines"][number]>[] => [
    { key: "date", header: "Tanggal", render: (line) => dayLabel(line.row.date) },
    { key: "note", header: "Keterangan", render: (line) => <span className="text-text-muted">{line.row.note || "—"}</span> },
    {
      key: "kind",
      header: "Jenis",
      render: (line) => <Badge tone={line.row.kind === "KREDIT" ? "warning" : "success"}>{line.row.kind === "KREDIT" ? "Kredit" : "Debit"}</Badge>,
    },
    { key: "amount", header: "Nominal", align: "right", render: (line) => rp(line.row.amount) },
    { key: "restan", header: "Restan", align: "right", render: (line) => rp(line.restan) },
    {
      key: "actions",
      header: "Aksi",
      align: "right",
      render: (line) => (
        <span className="inline-flex gap-1">
          <IconButton
            label={`Edit transaksi ${group.customerName}`}
            variant="ghost"
            onClick={() => setForm({ target: { id: line.row.id, customerName: line.row.customerName, date: line.row.date, kind: line.row.kind, amount: line.row.amount, note: line.row.note } })}
          >
            <Edit2 size={16} strokeWidth={1.75} aria-hidden />
          </IconButton>
          <IconButton label={`Hapus transaksi ${group.customerName}`} variant="ghost" onClick={() => setDeleteTarget(line.row)}>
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
          <h1 className="text-[28px] font-semibold tracking-tight">Tagihan</h1>
        </div>
        <Button onClick={() => setForm({ target: null })}>
          <Plus size={16} strokeWidth={1.75} aria-hidden /> Tambah transaksi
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
          { label: "Pelanggan", value: totals.customers.toLocaleString("id-ID") },
          { label: "Kredit", value: rp(totals.credit) },
          { label: "Debit", value: rp(totals.debit) },
          { label: "Restan", value: rp(totals.restan), tone: totals.restan > 0 ? "danger" : "success" },
        ]}
      />

      {months.length === 0 ? (
        <EmptyState title="Belum ada tagihan pada periode ini" description="Transaksi kredit dan debit pelanggan tampil per bulan di sini." />
      ) : (
        months.map((month) => (
          <section key={month.key} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold">{monthLabel(month.key)}</h2>
              <p className="text-sm text-text-muted">
                Kredit {rp(month.credit)} · Debit {rp(month.debit)} · {month.transactions} transaksi
              </p>
            </div>
            {month.items.map((group) => (
              <div key={group.customerName} className="flex flex-col gap-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-medium">{group.customerName}</h3>
                  <p className="text-sm text-text-muted">
                    Restan <span className={group.restan > 0 ? "text-danger" : "text-success"}>{rp(group.restan)}</span>
                  </p>
                </div>
                <DataTable
                  caption={`Transaksi ${group.customerName}`}
                  columns={columns(group)}
                  rows={group.lines}
                  rowKey={(line) => line.row.id}
                  empty={<EmptyState title="Belum ada transaksi" />}
                />
              </div>
            ))}
          </section>
        ))
      )}

      {form && <TagihanFormDialog target={form.target} onClose={() => setForm(null)} />}

      <Confirm
        open={deleteTarget !== null}
        title="Hapus transaksi?"
        description={deleteTarget ? `${deleteTarget.customerName} · ${rp(deleteTarget.amount)}. Restan pelanggan akan dihitung ulang.` : undefined}
        confirmLabel="Hapus"
        tone="danger"
        onConfirm={() => deleteTarget && deleteRow(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
