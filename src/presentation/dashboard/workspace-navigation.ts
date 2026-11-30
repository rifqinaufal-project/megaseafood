import type { Module } from "@/src/domain/dashboard";

export const moduleLabels: Record<Module, string> = {
  overview: "Umum",
  lapak: "Lapak",
  resto: "Resto & Online",
};

export const workspaceNavLabels = {
  lapak: [
    "Dashboard",
    "Batch",
    "Tagihan",
    "Komisi",
    "Pengadaan",
    "Pengeluaran",
    "Dana Plastik",
  ],
  resto: [
    "Dashboard",
    "Stok",
    "Invoice",
    "Pembayaran",
    "Utang",
    "Pengeluaran",
    "Restoran",
    "Supplier",
    "Laporan",
  ],
} as const satisfies Record<Exclude<Module, "overview">, readonly string[]>;
