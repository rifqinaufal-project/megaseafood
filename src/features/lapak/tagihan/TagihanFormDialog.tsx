"use client";

import { useState, type FormEvent } from "react";
import { today } from "@/src/domain/business-state";
import { asWholeRupiah } from "@/src/domain/form-input";
import { useBusiness } from "@/src/shell/business-provider";
import { Button } from "@/src/ui/Button";
import { Dialog } from "@/src/ui/Dialog";
import { Input, Select } from "@/src/ui/Input";
import { MoneyInput } from "@/src/ui/MoneyInput";
import { useToast } from "@/src/ui/toast";

export type TagihanTarget = {
  id: string;
  customerName: string;
  date: string;
  kind: "KREDIT" | "DEBIT";
  amount: number;
  note: string;
};

// Dialog satu transaksi tagihan. Aturan validasi tetap di business-commands; form hanya menampilkan pesannya.
export function TagihanFormDialog({ target, onClose }: { target: TagihanTarget | null; onClose: () => void }) {
  const { actions } = useBusiness();
  const { notify } = useToast();
  const [customerName, setCustomerName] = useState(target?.customerName ?? "");
  const [date, setDate] = useState(target?.date ?? today());
  const [kind, setKind] = useState<"KREDIT" | "DEBIT">(target?.kind ?? "KREDIT");
  const [amount, setAmount] = useState(target ? String(target.amount) : "");
  const [note, setNote] = useState(target?.note ?? "");
  const [error, setError] = useState("");

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const input = { customerName, date, kind, amount: asWholeRupiah(amount), note };
    const result = target ? actions.updateLapakSale(target.id, input) : actions.addLapakSale(input);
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
      title={target ? "Edit transaksi" : "Tambah transaksi"}
      description="Kredit menambah tagihan pelanggan, debit mengurangi."
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" form="tagihan-form" size="sm">
            Simpan
          </Button>
        </>
      }
    >
      <form id="tagihan-form" onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Input label="Nama pelanggan" value={customerName} onChange={(event) => setCustomerName(event.target.value)} />
        <div className="grid grid-cols-2 gap-4">
          <Input label="Tanggal" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          <Select label="Jenis" value={kind} onChange={(event) => setKind(event.target.value as "KREDIT" | "DEBIT")}>
            <option value="KREDIT">Kredit</option>
            <option value="DEBIT">Debit</option>
          </Select>
        </div>
        <MoneyInput
          label="Nominal"
          value={amount}
          error={error || undefined}
          onChange={(event) => {
            setAmount(event.target.value);
            setError("");
          }}
        />
        <Input label="Keterangan" value={note} onChange={(event) => setNote(event.target.value)} />
      </form>
    </Dialog>
  );
}
