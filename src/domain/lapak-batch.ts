import type { BusinessState } from "@/src/domain/business-state";
import { asMoney } from "@/src/domain/form-input";

type Batch = BusinessState["batches"][number];

export const BATCH_TABS = ["komisi", "pengeluaran"] as const;
export type BatchTab = (typeof BATCH_TABS)[number];

// Tab detail batch dibaca dari `?tab=`. Nilai tidak dikenal jatuh ke komisi, sesuai default halaman.
export function parseBatchTab(value: string | null | undefined): BatchTab {
  return (BATCH_TABS as readonly string[]).includes(value ?? "") ? (value as BatchTab) : "komisi";
}

// Komisi dan pengeluaran milik satu batch, terbaru dulu. Dipakai di detail batch.
export function batchRecords(
  data: Pick<BusinessState, "commissions" | "lapakExpenses">,
  batch: Pick<Batch, "id">,
) {
  const byDateDesc = <T extends { date: string }>(a: T, b: T) => b.date.localeCompare(a.date);
  return {
    commissions: data.commissions.filter((item) => item.batchId === batch.id).sort(byDateDesc),
    expenses: data.lapakExpenses.filter((item) => item.batchId === batch.id).sort(byDateDesc),
  };
}

// Input form komisi dan pengeluaran dalam bentuk teks, sebelum diubah menjadi angka.
export type CommissionDraft = { date: string; partner: string; amount: string; note: string };
export type ExpenseDraft = { date: string; expenseName: string; amount: string; notes: string };

// Nilai uang ke teks form, memakai koma sebagai pemisah desimal agar terbaca lagi oleh asMoney.
export function draftAmount(value: number): string {
  return String(value).replace(".", ",");
}

// Mengubah draft komisi menjadi input command. Jumlah boleh negatif (lihat aturan komisi).
export function commissionInput(batchId: string, draft: CommissionDraft) {
  return {
    batchId,
    date: draft.date,
    partner: draft.partner.trim(),
    amount: asMoney(draft.amount),
    note: draft.note.trim(),
  };
}

// Mengubah draft pengeluaran menjadi input command.
export function expenseInput(batchId: string, draft: ExpenseDraft) {
  return {
    batchId,
    date: draft.date,
    expenseName: draft.expenseName.trim(),
    amount: asMoney(draft.amount),
    notes: draft.notes.trim(),
  };
}

// Pesan validasi form komisi. Null berarti valid. Aturan yang sama dengan business-commands.
export function validateCommissionDraft(draft: CommissionDraft): string | null {
  if (!draft.date) return "Tanggal komisi wajib diisi";
  if (!draft.partner.trim()) return "Partner komisi wajib diisi";
  if (asMoney(draft.amount) === 0) return "Jumlah komisi wajib diisi; komisi boleh positif atau negatif";
  return null;
}

// Pesan validasi form pengeluaran. Jumlah harus lebih dari nol.
export function validateExpenseDraft(draft: ExpenseDraft): string | null {
  if (!draft.date) return "Tanggal pengeluaran wajib diisi";
  if (!draft.expenseName.trim()) return "Nama pengeluaran wajib diisi";
  if (asMoney(draft.amount) <= 0) return "Jumlah pengeluaran harus lebih dari nol";
  return null;
}

export function sumAmount<T extends { amount: number }>(items: readonly T[]) {
  return items.reduce((sum, item) => sum + item.amount, 0);
}
