"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Popover } from "@base-ui/react/popover";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/src/components/ui/button";

export function LapakFilterDateFields({ from = "", to = "", legend = "Tanggal transaksi" }: { from?: string; to?: string; legend?: string }) {
  return (
    <fieldset className="grid grid-cols-2 gap-2">
      <legend className="mb-1">{legend}</legend>
      <label>Dari<input type="date" name="from" defaultValue={from} /></label>
      <label>Sampai<input type="date" name="to" defaultValue={to} /></label>
    </fieldset>
  );
}

export default function LapakFilterPopover({ label, count, onApply, onReset, children }: {
  label: string;
  count: number;
  onApply: (fields: FormData, dates: { from: string; to: string }) => string | void;
  onReset: () => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const from = String(fields.get("from") ?? "");
    const to = String(fields.get("to") ?? "");
    const message = from && to && from > to
      ? "Tanggal akhir harus sama atau setelah tanggal awal."
      : onApply(fields, { from, to });
    if (message) { setError(message); return; }
    setOpen(false);
  }

  return (
    <Popover.Root modal={false} open={open} onOpenChange={(next) => { setError(""); setOpen(next); }}>
      <Popover.Trigger render={<Button variant="outline" className="min-h-11 rounded-full px-4" />} aria-label={label}>
        <SlidersHorizontal aria-hidden="true" /> Filter {count > 0 && <span className="lapak-filter-count">{count}</span>}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner align="end" sideOffset={7} collisionPadding={12} className="z-(--ui-overlay-layer)">
          <Popover.Popup className="dashboard-night dashboard-charcoal-overlay lapak-filter-popup">
            <Popover.Title>{label}</Popover.Title>
            {open && <form onSubmit={apply} className="grid gap-3">
              {children}
              {error && <p className="text-destructive" role="alert">{error}</p>}
              <div className="flex justify-between gap-2">
                <Button type="button" variant="ghost" onClick={() => { onReset(); setOpen(false); }}>Reset</Button>
                <Button type="submit">Terapkan</Button>
              </div>
            </form>}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
