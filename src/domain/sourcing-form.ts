import type { Sourcing } from "@/src/domain/business-state";
import { asMoney, asNumber, draftAmount } from "@/src/domain/form-input";

export type SourcingDraft = {
  date: string;
  sourceType: "SUPPLIER" | "BENGKELAN";
  name: string;
  type: string;
  weight: string;
  unit: string;
  price: string;
  payment1: string;
  payment1Date: string;
  payment2: string;
  payment2Date: string;
  payment3: string;
  payment3Date: string;
  note: string;
};

// Bentuk input command pengadaan dari draft form. Validasi lengkap tetap di business-commands.
export function sourcingInput(draft: SourcingDraft) {
  return {
    date: draft.date,
    sourceType: draft.sourceType,
    name: draft.name.trim(),
    type: draft.type.trim(),
    weight: asNumber(draft.weight),
    unit: draft.unit.trim() || "kg",
    price: asMoney(draft.price),
    payment1: asMoney(draft.payment1),
    payment1Date: draft.payment1Date,
    payment2: asMoney(draft.payment2),
    payment2Date: draft.payment2Date,
    payment3: asMoney(draft.payment3),
    payment3Date: draft.payment3Date,
    note: draft.note.trim(),
  };
}

export function sourcingDraft(item: Sourcing): SourcingDraft {
  return {
    date: item.date,
    sourceType: item.sourceType,
    name: item.name,
    type: item.type,
    weight: String(item.weight),
    unit: item.unit,
    price: draftAmount(item.price),
    payment1: draftAmount(item.payment1),
    payment1Date: item.payment1Date,
    payment2: draftAmount(item.payment2),
    payment2Date: item.payment2Date,
    payment3: draftAmount(item.payment3),
    payment3Date: item.payment3Date,
    note: item.note,
  };
}

// Status pembayaran satu baris pengadaan. Dipakai sebagai label di tabel.
export type SourcingPaymentStatus = "lunas" | "sebagian" | "belum";

export function sourcingPaymentStatus(item: Pick<Sourcing, "total" | "payment1" | "payment2" | "payment3">): SourcingPaymentStatus {
  const paid = item.payment1 + item.payment2 + item.payment3;
  if (paid <= 0) return "belum";
  return paid >= item.total ? "lunas" : "sebagian";
}

// Pengadaan diurutkan terbaru dulu, dengan nomor baris sebagai pemutus.
export function sortSourcings<T extends Pick<Sourcing, "date" | "sequence">>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => b.date.localeCompare(a.date) || b.sequence - a.sequence);
}
