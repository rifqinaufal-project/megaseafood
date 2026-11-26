"use client";

import { useState, type FormEvent } from "react";
import { formatRupiah, today, type BusinessState } from "@/src/domain/business-state";
import { draftAmount, asMoney } from "@/src/domain/form-input";
import { sourcingOutstanding } from "@/src/domain/sourcing";
import { useBusiness } from "@/src/shell/business-provider";
import { Button } from "@/src/ui/Button";
import { Dialog } from "@/src/ui/Dialog";
import { Input } from "@/src/ui/Input";
import { MoneyInput } from "@/src/ui/MoneyInput";
import { useToast } from "@/src/ui/toast";

type Item = BusinessState["sourcings"][number];
type Slot = 1 | 2 | 3;

const rp = (value: number) => `Rp ${formatRupiah(value)}`;

// Pembayaran pengadaan dalam 3 tahap. Satu tahap disimpan sekali; validasi jumlah dan tanggal ada di command.
// Tahap yang kosong tampil sebagai pilihan untuk diisi. Mengosongkan tahap juga lewat command yang sama.
export function PengadaanPaymentDialog({ item, onClose }: { item: Item; onClose: () => void }) {
  const { actions } = useBusiness();
  const { notify } = useToast();
  const [slot, setSlot] = useState<Slot | null>(null);
  const [draft, setDraft] = useState({ amount: "", date: "" });
  const [error, setError] = useState<string | null>(null);

  const open = (next: Slot) => {
    setError(null);
    setSlot(next);
    const amount = item[`payment${next}`];
    setDraft({ amount: amount > 0 ? draftAmount(amount) : "", date: item[`payment${next}Date`] || today() });
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!slot) return;
    const result = actions.updateSourcingPayment(item.id, slot, {
      amount: asMoney(draft.amount),
      date: draft.date,
    });
    if (!result.ok) {
      setError(result.message);
      return;
    }
    notify(result.message, "success");
    setSlot(null);
  };

  const slots: Slot[] = [1, 2, 3];
  const outstanding = sourcingOutstanding(item);

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Pembayaran ${item.name}`}
      description={`Total ${rp(item.total)} · sisa ${rp(outstanding)}`}
      footer={
        slot ? (
          <>
            <Button variant="secondary" size="sm" onClick={() => setSlot(null)}>
              Kembali
            </Button>
            <Button type="submit" form="pengadaan-payment-form" size="sm">
              Simpan tahap {slot}
            </Button>
          </>
        ) : (
          <Button variant="secondary" size="sm" onClick={onClose}>
            Tutup
          </Button>
        )
      }
    >
      {slot === null ? (
        <ul className="flex flex-col divide-y divide-border">
          {slots.map((number) => {
            const amount = item[`payment${number}`];
            const date = item[`payment${number}Date`];
            return (
              <li key={number} className="flex items-center justify-between gap-4 py-3">
                <div className="flex flex-col">
                  <span className="text-sm font-medium">Tahap {number}{number === 1 ? " · awal" : " · opsional"}</span>
                  <span className="text-sm text-text-muted">
                    {amount > 0 ? `${rp(amount)}${date ? ` · ${date}` : ""}` : "Belum dibayar"}
                  </span>
                </div>
                <Button variant="secondary" size="sm" onClick={() => open(number)}>
                  {amount > 0 ? "Ubah" : "Isi"}
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <form id="pengadaan-payment-form" onSubmit={submit} className="flex flex-col gap-4" noValidate>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <MoneyInput label={`Nominal tahap ${slot}`} value={draft.amount} onChange={(event) => { setError(null); setDraft({ ...draft, amount: event.target.value }); }} />
          <Input label="Tanggal bayar" type="date" value={draft.date} onChange={(event) => { setError(null); setDraft({ ...draft, date: event.target.value }); }} />
          <p className="text-xs text-text-muted">Isi nominal 0 untuk mengosongkan tahap ini.</p>
        </form>
      )}
    </Dialog>
  );
}
