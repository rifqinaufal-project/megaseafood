"use client";

import { CalendarDays } from "lucide-react";
import { MONTH_LABELS } from "@/src/domain/lapak-periods";

/** Month and year selector shared by the dashboard period controls. */
export function DashboardMonthPicker({ value, onChange }: { value: string; onChange: (month: string) => void }) {
  const [year, month] = value.split("-");
  return (
    <div className="dashboard-month-picker" role="group" aria-label="Pilih bulan dashboard">
      <CalendarDays size={16} aria-hidden="true" />
      <select aria-label="Bulan" value={month} onChange={(event) => onChange(`${year}-${event.currentTarget.value}`)}>
        {MONTH_LABELS.map((label, index) => <option key={label} value={String(index + 1).padStart(2, "0")}>{label}</option>)}
      </select>
      <input
        key={year}
        type="text"
        inputMode="numeric"
        aria-label="Tahun"
        defaultValue={year}
        maxLength={4}
        onBlur={(event) => {
          const nextYear = event.currentTarget.value;
          if (/^(?!0000)\d{4}$/.test(nextYear)) onChange(`${nextYear}-${month}`);
          else event.currentTarget.value = year;
        }}
        onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }}
      />
    </div>
  );
}
