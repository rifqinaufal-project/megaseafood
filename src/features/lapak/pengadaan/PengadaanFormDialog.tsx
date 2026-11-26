"use client";

import { useState, type FormEvent } from "react";
import { today } from "@/src/domain/business-state";
import { sourcingDraft, sourcingInput, type SourcingDraft } from "@/src/domain/sourcing-form";
import { useBusiness } from "@/src/shell/business-provider";
import { Button } from "@/src/ui/Button";
import { Dialog } from "@/src/ui/Dialog";
import { Input, Select } from "@/src/ui/Input";
import { MoneyInput } from "@/src/ui/MoneyInput";
import { useToast } from "@/src/ui/toast";

export type PengadaanTarget = { id: string };

const emptyDraft = (): SourcingDraft => ({
  date: today(),
  sourceType: "SUPPLIER",
  name: "",
  type: "",
  weight: "",
  unit: "kg",
  price: "",
  payment1: "0",
  payment1Date: "",
  payment2: "0",
  payment2Date: "",
  payment3: "0",
  payment3Date: "",
  note: "",
});

// Tambah atau edit satu catatan pengadaan. Pembayaran tidak diisi di sini; itu lewat PengadaanPaymentDialog.
// Pembayaran yang sudah ada ikut tersimpan saat edit. Aturan validasi dijalankan oleh command.
export function PengadaanFormDialog({ target, onClose }: { target: PengadaanTarget | null; onClose: () => void }) {
  const { state, actions } = useBusiness();
  const { notify } = useToast();
  const existing = target ? state.sourcings.find((item) => item.id === target.id) : undefined;

  const [draft, setDraft] = useState<SourcingDraft>(() => (existing ? sourcingDraft(existing) : emptyDraft()));
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof SourcingDraft>(key: K, value: SourcingDraft[K]) => {
    setError(null);
    setDraft((current) => ({ ...current, [key]: value }));
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const input = sourcingInput(draft);
    const result = existing ? actions.updateSourcing(existing.id, input) : actions.addSourcing(input);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    notify(result.message, "success");
    onClose();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      title={existing ? "Edit pengadaan" : "Tambah pengadaan"}
      description="Catat pembelian dari supplier atau bengkelan. Pembayaran diatur terpisah per tahap."
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" form="pengadaan-form" size="sm">
            Simpan
          </Button>
        </>
      }
    >
      <form id="pengadaan-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        {error && <p role="alert" className="text-sm text-danger sm:col-span-2">{error}</p>}
        <Input label="Tanggal" type="date" value={draft.date} onChange={(event) => set("date", event.target.value)} />
        <Select label="Sumber" value={draft.sourceType} onChange={(event) => set("sourceType", event.target.value as SourcingDraft["sourceType"])}>
          <option value="SUPPLIER">Supplier</option>
          <option value="BENGKELAN">Bengkelan</option>
        </Select>
        <Input label="Nama" value={draft.name} onChange={(event) => set("name", event.target.value)} placeholder="Nama supplier atau bengkelan" />
        <Input label="Jenis" value={draft.type} onChange={(event) => set("type", event.target.value)} placeholder="Contoh: Size 40" />
        <Input label="Bobot" type="number" inputMode="decimal" min="0" step="any" value={draft.weight} onChange={(event) => set("weight", event.target.value)} />
        <Input label="Satuan" value={draft.unit} onChange={(event) => set("unit", event.target.value)} />
        <MoneyInput label="Harga per satuan" value={draft.price} onChange={(event) => set("price", event.target.value)} />
        <div className="sm:col-span-2">
          <Input label="Catatan" value={draft.note} onChange={(event) => set("note", event.target.value)} />
        </div>
      </form>
    </Dialog>
  );
}
