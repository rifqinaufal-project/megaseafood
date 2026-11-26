"use client";

import { useState, type FormEvent } from "react";
import { useBusiness } from "@/src/shell/business-provider";
import { useToast } from "@/src/ui/toast";
import { Button } from "@/src/ui/Button";
import { Dialog } from "@/src/ui/Dialog";
import { Input, Textarea } from "@/src/ui/Input";

export type BatchFormTarget = { id: string; startDate: string; notes: string };

// Dialog buat atau edit batch. Aturan validasi tetap di business-commands; form hanya menampilkan pesannya.
// Komponen ini dipasang saat dialog dibuka dan dilepas saat ditutup, jadi state awal selalu segar.
export function BatchFormDialog({ target, onClose }: { target: BatchFormTarget | null; onClose: () => void }) {
  const { actions } = useBusiness();
  const { notify } = useToast();
  const [startDate, setStartDate] = useState(target?.startDate ?? "");
  const [notes, setNotes] = useState(target?.notes ?? "");
  const [error, setError] = useState("");

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const input = { startDate, notes };
    // Edit dan buat memakai command berbeda; keduanya mengembalikan hasil yang sama bentuknya.
    const result = target ? actions.updateBatch(target.id, input) : actions.createBatch(input);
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
      title={target ? "Edit batch" : "Buat batch"}
      description="Batch mengelompokkan komisi dan pengeluaran Lapak."
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" form="batch-form" size="sm">
            Simpan
          </Button>
        </>
      }
    >
      <form id="batch-form" onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Input
          label="Tanggal mulai"
          type="date"
          value={startDate}
          onChange={(event) => {
            setStartDate(event.target.value);
            setError("");
          }}
          error={error || undefined}
        />
        <Textarea label="Catatan" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Contoh: Pasar Muara Baru" />
      </form>
    </Dialog>
  );
}
