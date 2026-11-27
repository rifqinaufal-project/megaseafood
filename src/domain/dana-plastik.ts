import { isBusinessDate } from "@/src/domain/business-integrity";

export const DANA_PLASTIK_LABELS = {
  PEMASUKAN: "Pemasukan",
  PENGELUARAN: "Pengeluaran",
} as const;

export type DanaPlastikInput = {
  date: string;
  kind: keyof typeof DANA_PLASTIK_LABELS;
  amount: number;
  note: string;
};

export type DanaPlastikEntry = DanaPlastikInput & { id: string };

/** Dana Plastik menyimpan nominal positif; jenis transaksi menentukan arah dana. */
export function validateDanaPlastikEntry({ date, kind, amount, note }: Record<keyof DanaPlastikInput, unknown>) {
  if (typeof date !== "string" || !isBusinessDate(date)) return "Tanggal transaksi wajib valid";
  if (kind !== "PEMASUKAN" && kind !== "PENGELUARAN") return "Pilih jenis transaksi";
  if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount <= 0) return "Jumlah harus berupa Rupiah utuh dan lebih dari nol";
  if (typeof note !== "string") return "Catatan tidak valid";
  return null;
}

export function danaPlastikMovement(entry: DanaPlastikEntry) {
  return entry.kind === "PEMASUKAN" ? entry.amount : -entry.amount;
}

export function danaPlastikTotals(entries: readonly DanaPlastikEntry[]) {
  let income = 0;
  let expense = 0;
  for (const entry of entries) {
    if (entry.kind === "PEMASUKAN") income += entry.amount;
    else expense += entry.amount;
  }
  return { income, expense, balance: income - expense };
}
