"use client";

import { useState } from "react";
import { ArrowUpRight, Plus, Trash2 } from "lucide-react";
import LapakFilterPopover, { LapakFilterDateFields } from "./components/LapakFilterPopover";
import { formatRupiah, type BusinessState } from "@/src/domain/business-state";
import { dayLabel, groupByMonth } from "@/src/domain/lapak-periods";
import { LapakDataTable, LapakTableToolbar } from "./components/LapakDataTable";
import SummaryStats from "./components/SummaryStats";
import WorkspaceHeader from "./components/WorkspaceHeader";

const money = (amount: number) => `Rp ${formatRupiah(amount)}`;
const defaults = { from: "", to: "", result: "all", sort: "newest" };

export default function BatchListPage({ state, onCreate, onOpen, onDelete }: {
  state: BusinessState;
  onCreate: () => void;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(defaults);
  const count = Number(Boolean(filters.from || filters.to)) + Number(filters.result !== "all") + Number(filters.sort !== "newest");
  const term = search.trim().toLocaleLowerCase("id");
  const totals = new Map<string, { revenue: number; cost: number }>();
  function accumulate(id: string, key: "revenue" | "cost", amount: number) {
    const total = totals.get(id) ?? { revenue: 0, cost: 0 };
    total[key] += amount;
    totals.set(id, total);
  }
  for (const item of state.commissions) accumulate(item.batchId, "revenue", item.amount);
  for (const item of state.lapakExpenses) accumulate(item.batchId, "cost", item.amount);
  const visible = state.batches.map((batch) => {
    const { revenue, cost } = totals.get(batch.id) ?? { revenue: 0, cost: 0 };
    return { ...batch, revenue, cost, profit: revenue - cost };
  }).filter((batch) => (
    `${batch.batchNumber} ${batch.notes}`.toLocaleLowerCase("id").includes(term) &&
    (!filters.from || batch.startDate >= filters.from) &&
    (!filters.to || batch.startDate <= filters.to) &&
    (filters.result === "all" || (filters.result === "profit" && batch.profit > 0) ||
      (filters.result === "loss" && batch.profit < 0) || (filters.result === "even" && batch.profit === 0))
  ));
  const summary = visible.reduce((sum, batch) => ({
    revenue: sum.revenue + batch.revenue,
    cost: sum.cost + batch.cost,
  }), { revenue: 0, cost: 0 });
  const profit = summary.revenue - summary.cost;
  const months = groupByMonth(visible, (batch) => batch.startDate, (batch) => batch.revenue);
  const sortRows = (a: typeof visible[number], b: typeof visible[number]) =>
    (filters.sort === "profit" ? b.profit - a.profit : 0) ||
    (filters.sort === "oldest" ? a.startDate.localeCompare(b.startDate) : b.startDate.localeCompare(a.startDate));

  return (
    <div className="workspace-page batch-register">
      <WorkspaceHeader eyebrow="Lapak / Batch" title="Batch Lapak" description="Lihat pendapatan dan biaya untuk setiap batch." actions={
        <button className="primary-button" type="button" onClick={onCreate}><Plus size={16} /> Buat batch</button>
      } />
      <SummaryStats className="batch-register-stats" stats={[
        { label: "Total batch", value: visible.length, detail: term || count ? "Sesuai filter" : "Semua batch" },
        { label: "Pendapatan", value: money(summary.revenue) },
        { label: "Total biaya", value: money(summary.cost) },
        { label: "Profit", value: money(profit), className: profit < 0 ? "batch-stat-loss" : "batch-stat-profit" },
      ]} />
      <section className="batch-register-surface" aria-label="Daftar batch">
        <LapakTableToolbar search={search} onSearch={setSearch} searchLabel="Cari batch" placeholder="Cari batch…">
          <small className="batch-list-count" aria-live="polite">{visible.length} batch · {months.length} bulan</small>
          <BatchFilters filters={filters} count={count} onChange={setFilters} />
        </LapakTableToolbar>
        {months.length ? (
          <LapakDataTable label="Daftar batch Lapak" scrollLabel="Tabel batch" className="batch-register-table" wrapClassName="batch-register-scroll" columns={[
            { label: "Batch" }, { label: "Tanggal" }, { label: "Pendapatan" },
            { label: "Biaya" }, { label: "Profit" }, { label: "Aksi" },
          ]}>
              {months.map((month) => (
                <tbody key={month.key} aria-label={`Batch ${month.label}`}>
                  <tr className="batch-month-divider"><th scope="rowgroup" colSpan={6}><span>{month.label}</span> <small>{month.items.length} batch</small><span className="batch-month-revenue">Pendapatan <b>{money(month.total)}</b></span></th></tr>
                  {[...month.items].sort(sortRows).map((batch) => (
                    <tr className="batch-register-row" key={batch.id} onClick={(event) => {
                      if ((event.target as Element).closest("button, a")) return;
                      if (window.getSelection()?.toString()) return;
                      onOpen(batch.id);
                    }}>
                      <th scope="row"><button type="button" className="batch-record-link" aria-label={`Buka detail ${batch.batchNumber}`} onClick={() => onOpen(batch.id)}>{batch.batchNumber}<ArrowUpRight size={13} aria-hidden="true" /></button>{batch.notes.trim() && <small>{/^batch\b/i.test(batch.notes.trim()) ? batch.notes.trim() : `Batch ${batch.notes.trim()}`}</small>}</th>
                      <td className="batch-record-date">{batch.startDate ? <time dateTime={batch.startDate}>{dayLabel(batch.startDate)}</time> : "Tanpa tanggal"}</td>
                      <td>{money(batch.revenue)}</td><td>{money(batch.cost)}</td>
                      <td className={batch.profit > 0 ? "batch-profit" : batch.profit < 0 ? "batch-loss" : undefined}>{money(batch.profit)}</td>
                      <td><div className="batch-record-actions">
                        <button type="button" aria-label={`Hapus ${batch.batchNumber}`} title="Hapus" onClick={() => onDelete(batch.id)}><Trash2 size={15} /></button>
                      </div></td>
                    </tr>
                  ))}
                </tbody>
              ))}
          </LapakDataTable>
        ) : <div className="empty-state">{state.batches.length ? "Tidak ada batch yang cocok dengan pencarian atau filter." : "Belum ada batch."}</div>}
      </section>
    </div>
  );
}

function BatchFilters({ filters, count, onChange }: {
  filters: typeof defaults;
  count: number;
  onChange: (value: typeof defaults) => void;
}) {
  return (
    <LapakFilterPopover label="Filter batch" count={count}
      onApply={(fields, dates) => onChange({ ...dates, result: String(fields.get("result")), sort: String(fields.get("sort")) })}
      onReset={() => onChange(defaults)}>
      <LapakFilterDateFields from={filters.from} to={filters.to} legend="Tanggal batch" />
      <label>Hasil<select name="result" defaultValue={filters.result}><option value="all">Semua hasil</option><option value="profit">Untung</option><option value="loss">Rugi</option><option value="even">Impas</option></select></label>
      <label>Urutkan per bulan<select name="sort" defaultValue={filters.sort}><option value="newest">Tanggal terbaru</option><option value="oldest">Tanggal terlama</option><option value="profit">Profit tertinggi</option></select></label>
    </LapakFilterPopover>
  );
}
