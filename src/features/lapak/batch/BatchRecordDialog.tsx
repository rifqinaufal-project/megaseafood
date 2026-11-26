"use client";

import { useState, type FormEvent } from "react";
import { today } from "@/src/domain/business-state";
import { draftAmount } from "@/src/domain/form-input";
import {
  commissionInput,
  expenseInput,
  validateCommissionDraft,
  validateExpenseDraft,
  type CommissionDraft,
  type ExpenseDraft,
  type BatchTab,
} from "@/src/domain/lapak-batch";
import { useBusiness } from "@/src/shell/business-provider";
import { Button } from "@/src/ui/Button";
import { Dialog } from "@/src/ui/Dialog";
import { Input, Textarea } from "@/src/ui/Input";
import { MoneyInput } from "@/src/ui/MoneyInput";
import { useToast } from "@/src/ui/toast";

export type RecordTarget = { kind: "komisi" | "pengeluaran"; id: string };

// Dialog tambah atau edit satu komisi/pengeluaran dalam batch. Aturan validasi ada di domain;
// form hanya menampilkan pesannya. Dipasang saat dibuka, jadi state awal selalu segar.
export function BatchRecordDialog({
  batchId,
  tab,
  target,
  onClose,
}: {
  batchId: string;
  tab: BatchTab;
  target: RecordTarget | null;
  onClose: () => void;
}) {
  const { state, actions } = useBusiness();
  const { notify } = useToast();

  const existingCommission = target?.kind === "komisi" ? state.commissions.find((item) => item.id === target.id) : undefined;
  const existingExpense = target?.kind === "pengeluaran" ? state.lapakExpenses.find((item) => item.id === target.id) : undefined;

  const [commission, setCommission] = useState<CommissionDraft>({
    date: existingCommission?.date ?? today(),
    partner: existingCommission?.partner ?? "",
    amount: existingCommission ? draftAmount(existingCommission.amount) : "",
    note: existingCommission?.note ?? "",
  });
  const [expense, setExpense] = useState<ExpenseDraft>({
    date: existingExpense?.date ?? today(),
    expenseName: existingExpense?.expenseName ?? "",
    amount: existingExpense ? draftAmount(existingExpense.amount) : "",
    notes: existingExpense?.notes ?? "",
  });
  const [error, setError] = useState<string | null>(null);

  const isCommission = tab === "komisi";
  const editing = target !== null;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = isCommission ? validateCommissionDraft(commission) : validateExpenseDraft(expense);
    if (message) {
      setError(message);
      return;
    }
    let result;
    if (isCommission) {
      const input = commissionInput(batchId, commission);
      result = target ? actions.updateCommission(target.id, input) : actions.addCommission(input);
    } else {
      const input = expenseInput(batchId, expense);
      result = target ? actions.updateLapakExpense(target.id, input) : actions.addLapakExpense(input);
    }
    if (!result.ok) {
      setError(result.message);
      return;
    }
    notify(result.message, "success");
    onClose();
  };

  const clearError = () => setError(null);

  return (
    <Dialog
      open
      onClose={onClose}
      title={`${editing ? "Edit" : "Tambah"} ${isCommission ? "komisi" : "pengeluaran"}`}
      description={isCommission ? "Komisi dari partner untuk batch ini. Boleh negatif." : "Biaya yang dikeluarkan untuk batch ini."}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" form="batch-record-form" size="sm">
            Simpan
          </Button>
        </>
      }
    >
      <form id="batch-record-form" onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {isCommission ? (
          <>
            <Input label="Tanggal" type="date" value={commission.date} onChange={(event) => { clearError(); setCommission({ ...commission, date: event.target.value }); }} />
            <Input label="Partner" value={commission.partner} onChange={(event) => { clearError(); setCommission({ ...commission, partner: event.target.value }); }} placeholder="Nama partner" />
            <MoneyInput label="Jumlah" value={commission.amount} onChange={(event) => { clearError(); setCommission({ ...commission, amount: event.target.value }); }} error={error ?? undefined} />
            <Textarea label="Catatan" value={commission.note} onChange={(event) => setCommission({ ...commission, note: event.target.value })} />
          </>
        ) : (
          <>
            <Input label="Tanggal" type="date" value={expense.date} onChange={(event) => { clearError(); setExpense({ ...expense, date: event.target.value }); }} />
            <Input label="Nama pengeluaran" value={expense.expenseName} onChange={(event) => { clearError(); setExpense({ ...expense, expenseName: event.target.value }); }} placeholder="Contoh: Es batu" />
            <MoneyInput label="Jumlah" value={expense.amount} onChange={(event) => { clearError(); setExpense({ ...expense, amount: event.target.value }); }} error={error ?? undefined} />
            <Textarea label="Catatan" value={expense.notes} onChange={(event) => setExpense({ ...expense, notes: event.target.value })} />
          </>
        )}
      </form>
    </Dialog>
  );
}
