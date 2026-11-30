"use client";

import { useState, type FormEvent } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/src/components/ui/dialog";
import { dayLabel, type DateRange } from "@/src/domain/lapak-periods";

export default function LapakDateFilter({ range, onChange }: {
  range: DateRange | null;
  onChange: (range: DateRange | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const reversed = Boolean(from && to && from > to);

  const apply = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const start = String(fields.get("from") ?? "");
    const end = String(fields.get("to") ?? "");
    if (!start || !end || start > end) return;
    onChange({ from: start, to: end });
    setOpen(false);
  };

  return (
    <div className="lapak-filter-tools">
      {range && <span className="lapak-filter-range">{dayLabel(range.from)} – {dayLabel(range.to)}</span>}
      <Dialog open={open} onOpenChange={(next) => {
        if (next) {
          setFrom(range?.from ?? "");
          setTo(range?.to ?? "");
        }
        setOpen(next);
      }}>
        <DialogTrigger render={<Button variant="outline" className="min-h-11 rounded-full px-3" />} aria-label="Filter tanggal">
          <SlidersHorizontal aria-hidden="true" /> Filter{range && <span aria-hidden="true">· 1</span>}
        </DialogTrigger>
        <DialogContent className="dashboard-night dashboard-charcoal-overlay lapak-filter-dialog" showCloseButton={false}>
          <DialogTitle>Filter tanggal</DialogTitle>
          <DialogDescription>Pilih tanggal awal dan akhir. Hasil tetap dikelompokkan per bulan.</DialogDescription>
          <form className="grid gap-3" onSubmit={apply}>
            <label className="grid gap-1">Tanggal awal<input required name="from" type="date" defaultValue={range?.from ?? ""} onInput={(event) => setFrom(event.currentTarget.value)} /></label>
            <label className="grid gap-1">Tanggal akhir<input required name="to" type="date" defaultValue={range?.to ?? ""} onInput={(event) => setTo(event.currentTarget.value)} /></label>
            {reversed && <p className="text-destructive" role="alert">Tanggal akhir tidak boleh sebelum tanggal awal.</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" type="button" disabled={!range} onClick={() => { onChange(null); setOpen(false); }}>Hapus filter</Button>
              <DialogClose render={<Button variant="outline" type="button" />}>Batal</DialogClose>
              <Button type="submit" disabled={reversed}>Terapkan</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
