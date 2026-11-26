"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Edit2, Plus, Trash2 } from "lucide-react";
import { formatRupiah } from "@/src/domain/business-state";
import { dayLabel } from "@/src/domain/lapak-periods";
import { batchDisplayName } from "@/src/domain/lapak-totals";
import { batchRecords, parseBatchTab, sumAmount, type BatchTab } from "@/src/domain/lapak-batch";
import { useBusiness } from "@/src/shell/business-provider";
import { BatchRecordDialog, type RecordTarget } from "@/src/features/lapak/batch/BatchRecordDialog";
import { BatchFormDialog, type BatchFormTarget } from "@/src/features/lapak/batch/BatchFormDialog";
import { Button } from "@/src/ui/Button";
import { Confirm } from "@/src/ui/Confirm";
import { DataTable, type DataColumn } from "@/src/ui/DataTable";
import { EmptyState } from "@/src/ui/EmptyState";
import { IconButton } from "@/src/ui/IconButton";
import { MetricStrip } from "@/src/ui/MetricStrip";
import { Tabs } from "@/src/ui/Tabs";
import { useToast } from "@/src/ui/toast";

const rp = (value: number) => `Rp ${formatRupiah(value)}`;

// Detail satu batch: ringkasan, dan tab Komisi atau Pengeluaran yang dipilih lewat `?tab=`.
// Form tambah dan edit dibuka sebagai dialog. Hapus memakai konfirmasi.
export function BatchDetailPage({ batchId }: { batchId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { state, actions, hydrated, loadError } = useBusiness();
  const { notify } = useToast();
  const tab = parseBatchTab(searchParams.get("tab"));

  const [recordForm, setRecordForm] = useState<{ tab: BatchTab; target: RecordTarget | null } | null>(null);
  const [batchForm, setBatchForm] = useState<BatchFormTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ tab: BatchTab; id: string; label: string } | null>(null);
  const [confirmBatchDelete, setConfirmBatchDelete] = useState(false);

  if (loadError) return <p className="text-sm text-danger">Data batch gagal dimuat. {loadError}</p>;
  if (!hydrated) return <p className="text-sm text-text-muted">Memuat batch…</p>;

  const batch = state.batches.find((item) => item.id === batchId);
  if (!batch)
    return (
      <EmptyState
        title="Batch tidak ditemukan"
        description="Batch ini mungkin sudah dihapus."
        action={
          <Button size="sm" variant="secondary" onClick={() => router.push("/lapak/batch")}>
            Kembali ke daftar batch
          </Button>
        }
      />
    );

  const { commissions, expenses } = batchRecords(state, batch);
  const commissionTotal = sumAmount(commissions);
  const expenseTotal = sumAmount(expenses);

  const tabHref = (value: BatchTab) => `/lapak/batch/${encodeURIComponent(batch.id)}?tab=${value}`;

  const commissionColumns: DataColumn<(typeof commissions)[number]>[] = [
    { key: "date", header: "Tanggal", render: (row) => dayLabel(row.date) },
    { key: "partner", header: "Partner", render: (row) => <span className="font-medium">{row.partner}</span> },
    { key: "note", header: "Catatan", render: (row) => <span className="text-text-muted">{row.note || "—"}</span> },
    { key: "amount", header: "Jumlah", align: "right", render: (row) => <span className={row.amount < 0 ? "text-danger" : ""}>{rp(row.amount)}</span> },
    { key: "actions", header: "", align: "right", render: (row) => <RowActions label={row.partner} onEdit={() => setRecordForm({ tab: "komisi", target: { kind: "komisi", id: row.id } })} onDelete={() => setDeleteTarget({ tab: "komisi", id: row.id, label: row.partner })} /> },
  ];

  const expenseColumns: DataColumn<(typeof expenses)[number]>[] = [
    { key: "date", header: "Tanggal", render: (row) => dayLabel(row.date) },
    { key: "expenseName", header: "Pengeluaran", render: (row) => <span className="font-medium">{row.expenseName}</span> },
    { key: "notes", header: "Catatan", render: (row) => <span className="text-text-muted">{row.notes || "—"}</span> },
    { key: "amount", header: "Jumlah", align: "right", render: (row) => rp(row.amount) },
    { key: "actions", header: "", align: "right", render: (row) => <RowActions label={row.expenseName} onEdit={() => setRecordForm({ tab: "pengeluaran", target: { kind: "pengeluaran", id: row.id } })} onDelete={() => setDeleteTarget({ tab: "pengeluaran", id: row.id, label: row.expenseName })} /> },
  ];

  const addLabel = tab === "komisi" ? "Tambah komisi" : "Tambah pengeluaran";
  const deleteCommand = deleteTarget?.tab === "komisi" ? actions.deleteCommission : actions.deleteLapakExpense;

  return (
    <div className="flex flex-col gap-8 pt-6">
      <div className="flex flex-col gap-3">
        <Link href="/lapak/batch" className="w-fit text-sm text-text-muted hover:text-text">
          ← Semua batch
        </Link>
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-sm text-text-muted">
              {batch.batchNumber} · {dayLabel(batch.startDate)}
            </p>
            <h1 className="text-[28px] font-semibold tracking-tight">{batchDisplayName(batch.notes)}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => setBatchForm({ id: batch.id, startDate: batch.startDate, notes: batch.notes })}>
              <Edit2 size={15} strokeWidth={1.75} aria-hidden /> Edit batch
            </Button>
            <Button variant="danger" size="sm" onClick={() => setConfirmBatchDelete(true)}>
              <Trash2 size={15} strokeWidth={1.75} aria-hidden /> Hapus batch
            </Button>
          </div>
        </header>
      </div>

      <MetricStrip
        items={[
          { label: "Komisi", value: rp(commissionTotal), tone: commissionTotal < 0 ? "danger" : "default" },
          { label: "Pengeluaran", value: rp(expenseTotal) },
          { label: "Profit", value: rp(commissionTotal - expenseTotal), tone: commissionTotal - expenseTotal < 0 ? "danger" : "success" },
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs
          label="Isi batch"
          items={[
            { label: "Komisi", href: tabHref("komisi"), active: tab === "komisi", count: commissions.length },
            { label: "Pengeluaran", href: tabHref("pengeluaran"), active: tab === "pengeluaran", count: expenses.length },
          ]}
        />
        <Button size="sm" onClick={() => setRecordForm({ tab, target: null })}>
          <Plus size={16} strokeWidth={1.75} aria-hidden /> {addLabel}
        </Button>
      </div>

      {tab === "komisi" ? (
        <DataTable
          caption={`Komisi ${batch.batchNumber}`}
          columns={commissionColumns}
          rows={commissions}
          rowKey={(row) => row.id}
          empty={<EmptyState title="Belum ada komisi" description="Catat komisi yang masuk dari batch ini." />}
          footer={commissions.length ? { label: `Total ${commissions.length} komisi`, values: { amount: rp(commissionTotal) } } : undefined}
        />
      ) : (
        <DataTable
          caption={`Pengeluaran ${batch.batchNumber}`}
          columns={expenseColumns}
          rows={expenses}
          rowKey={(row) => row.id}
          empty={<EmptyState title="Belum ada pengeluaran" description="Catat biaya yang dikeluarkan untuk batch ini." />}
          footer={expenses.length ? { label: `Total ${expenses.length} pengeluaran`, values: { amount: rp(expenseTotal) } } : undefined}
        />
      )}

      {recordForm && (
        <BatchRecordDialog
          batchId={batch.id}
          tab={recordForm.tab}
          target={recordForm.target}
          onClose={() => setRecordForm(null)}
        />
      )}

      {batchForm && <BatchFormDialog target={batchForm} onClose={() => setBatchForm(null)} />}

      <Confirm
        open={deleteTarget !== null}
        title={`Hapus ${deleteTarget?.tab === "komisi" ? "komisi" : "pengeluaran"}?`}
        description={deleteTarget ? `"${deleteTarget.label}" akan dihapus dari batch ini.` : ""}
        confirmLabel="Hapus"
        tone="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          const result = deleteCommand(deleteTarget.id);
          notify(result.message, result.ok ? "success" : "error");
          setDeleteTarget(null);
        }}
      />

      <Confirm
        open={confirmBatchDelete}
        title={`Hapus ${batch.batchNumber}?`}
        description="Komisi dan pengeluaran yang terkait dengan batch ini ikut terhapus."
        confirmLabel="Hapus batch"
        tone="danger"
        onCancel={() => setConfirmBatchDelete(false)}
        onConfirm={() => {
          const result = actions.deleteBatch(batch.id);
          notify(result.message, result.ok ? "success" : "error");
          setConfirmBatchDelete(false);
          if (result.ok) router.push("/lapak/batch");
        }}
      />
    </div>
  );
}

function RowActions({ label, onEdit, onDelete }: { label: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <span className="inline-flex gap-1">
      <IconButton label={`Edit ${label}`} variant="ghost" onClick={onEdit}>
        <Edit2 size={16} strokeWidth={1.75} aria-hidden />
      </IconButton>
      <IconButton label={`Hapus ${label}`} variant="ghost" onClick={onDelete}>
        <Trash2 size={16} strokeWidth={1.75} aria-hidden />
      </IconButton>
    </span>
  );
}
