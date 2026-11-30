"use client";

import { ArrowDownLeft, ArrowUpRight, ChevronRight, Plus, TrendingUp, Truck } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import {
  formatRupiah,
  today,
  type BusinessState,
} from "@/src/domain/business-state";
import {
  dailyLapakTotals,
  type DailyLapakTotal,
  topProfitBatches,
} from "@/src/domain/lapak-dashboard";
import {
  LAPAK_PERIODS,
  dayMonthLabel,
  groupByDay,
  groupByMonth,
  inRange,
  periodRange,
  type LapakPeriod,
} from "@/src/domain/lapak-periods";
import type { NavigateTarget } from "./shell/dashboard-navigation-context";

const money = (amount: number) => `Rp ${formatRupiah(amount)}`;

/** Render the existing Lapak dashboard for the temporary catch-all adapter. */
export function LapakDashboard({
  business,
  period,
  onPeriodChange,
  onNavigate,
}: {
  business: BusinessState;
  period: LapakPeriod;
  onPeriodChange: (period: LapakPeriod) => void;
  onNavigate: NavigateTarget;
}) {
  const anchor = today();
  // Same period rules as the Lapak pages: Harian = one day, Mingguan = Senin–Minggu, Bulanan = one month.
  const range = periodRange(period, anchor);
  const inPeriod = (date: string) => inRange(date, range);
  const commissions = business.commissions.filter((item) =>
    inPeriod(item.date),
  );
  const sourcings = business.sourcings.filter((item) => inPeriod(item.date));
  const sales = business.lapakSales.filter((item) => inPeriod(item.date));
  const expenses = business.lapakExpenses.filter((item) => inPeriod(item.date));
  const commissionTotal = commissions.reduce(
    (sum, item) => sum + item.amount,
    0,
  );
  const salesTotal = sales.reduce(
    (sum, item) => sum + (item.kind === "KREDIT" ? item.amount : 0),
    0,
  );
  const sourcingTotal = sourcings.reduce((sum, item) => sum + item.total, 0);
  const expenseTotal = expenses.reduce((sum, item) => sum + item.amount, 0);
  const batchIds = [
    ...new Set(
      // Sales are standalone, so only commission and expense records mark a batch as used.
      [...commissions, ...expenses].map((item) => item.batchId),
    ),
  ];
  const batchGroups = groupByMonth(
    batchIds
      .map((batchId) => business.batches.find((batch) => batch.id === batchId))
      .filter((batch): batch is BusinessState["batches"][number] =>
        Boolean(batch),
      ),
    (batch) => batch.startDate,
    (batch) =>
      commissions
        .filter((item) => item.batchId === batch.id)
        .reduce((sum, item) => sum + item.amount, 0),
  ).map((month) => ({
    ...month,
    days: groupByDay(month.items, (batch) => batch.startDate),
  }));
  const dailyTotals = dailyLapakTotals(business, anchor);
  const topBatches = topProfitBatches(business.batches, commissions, expenses);
  const stats = [
    { label: "Pendapatan", value: commissionTotal + salesTotal, detail: `${commissions.length + sales.length} transaksi`, icon: ArrowDownLeft },
    { label: "Total biaya", value: expenseTotal, detail: `${expenses.length} pengeluaran`, icon: ArrowUpRight },
    { label: "Profit kotor", value: commissionTotal + salesTotal - expenseTotal, detail: `${batchIds.length} batch terlibat`, icon: TrendingUp },
  ];
  const openBatch = (id: string) => onNavigate("lapak", "Batch", false, undefined, id);
  return (
    <div className="lapak-overview">
      <header className="lapak-overview-head">
        <div>
          <h1>Dashboard Lapak</h1>
          <p>Pendapatan, biaya, dan aktivitas batch dalam satu tampilan.</p>
        </div>
        <div className="lapak-overview-periods" role="group" aria-label="Periode dashboard Lapak">
          {LAPAK_PERIODS.map((option) => (
            <button key={option} type="button" aria-pressed={option === period} onClick={() => onPeriodChange(option)}>
              {option}
            </button>
          ))}
        </div>
      </header>

      <div className="lapak-bento">
        <div className="lapak-bento-main">
          <div className="lapak-bento-metrics">
            {stats.map(({ label, value, detail, icon: Icon }) => (
              <section className="lapak-tile lapak-kpi" key={label}>
                <span className="lapak-tile-icon"><Icon size={18} aria-hidden="true" /></span>
                <h2>{label}</h2>
                <strong>{money(value)}</strong>
                <p>{detail}</p>
              </section>
            ))}
          </div>
          <section className="lapak-tile lapak-trend">
            <header><h2>Tren keuangan</h2><p>7 hari hingga tanggal acuan</p></header>
            <div className="lapak-trend-body">
              <div className="lapak-trend-total">
                <span>Profit 7 hari</span>
                <strong>{money(dailyTotals.reduce((sum, day) => sum + day.profit, 0))}</strong>
                <small>Pendapatan dikurangi biaya</small>
              </div>
              <ProfitBars days={dailyTotals.toReversed()} />
            </div>
          </section>
          <section className="lapak-tile">
            <header><h2>Total harian</h2><p>Rincian pendapatan, biaya, dan profit</p></header>
            {dailyTotals.some((day) => day.income || day.cost) ? (
              <div className="lapak-daily-scroll" tabIndex={0} role="region" aria-label="Tabel total harian">
                <table>
                  <thead><tr>{["Tanggal", "Pendapatan", "Biaya", "Profit"].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
                  <tbody>{dailyTotals.map((day) => (
                    <tr key={day.date}>
                      <th scope="row">{dayMonthLabel(day.date)}</th>
                      <td>{money(day.income)}</td><td>{money(day.cost)}</td>
                      <td className={day.profit < 0 ? "lapak-loss" : day.profit > 0 ? "lapak-gain" : undefined}>{money(day.profit)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            ) : <p className="lapak-tile-empty">Belum ada transaksi dalam 7 hari ini.</p>}
          </section>
        </div>

        <div className="lapak-bento-side">
          <section className="lapak-tile lapak-procurement">
            <span className="lapak-tile-icon"><Truck size={18} aria-hidden="true" /></span>
            <h2>Pengadaan &amp; Bengkelan</h2>
            <strong>{money(sourcingTotal)}</strong>
            <p>{sourcings.length} catatan · di luar profit kotor</p>
            <Button variant="outline" className="mt-4 min-h-10 w-full justify-between rounded-full" type="button" onClick={() => onNavigate("lapak", "Pengadaan")}>
              Lihat pengadaan <ArrowUpRight data-icon="inline-end" />
            </Button>
          </section>
          <section className="lapak-tile">
            <header><h2>Batch paling menguntungkan</h2><p>Pada periode terpilih</p></header>
            {topBatches.length ? (
              <ol className="lapak-ranked-batches">
                {topBatches.map(({ batch, profit }, index) => (
                  <li key={batch.id}>
                    <button type="button" onClick={() => openBatch(batch.id)}>
                      <span aria-hidden="true" className="lapak-rank">{index + 1}</span>
                      <span className="min-w-0"><b>{batch.batchNumber}</b><small>{batch.notes || "Tanpa catatan"}</small></span>
                      <strong className={profit < 0 ? "lapak-loss" : "lapak-gain"}>{money(profit)}</strong>
                      <ChevronRight size={15} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ol>
            ) : <p className="lapak-tile-empty">Belum ada batch dengan pendapatan atau biaya pada periode ini.</p>}
          </section>
        </div>
      </div>

      <section className="lapak-tile lapak-batch-overview">
        <header>
          <div><h2>Ringkasan batch</h2><p>Pendapatan dan biaya per batch pada periode terpilih</p></div>
          <Button className="min-h-10 rounded-full" type="button" onClick={() => onNavigate("lapak", "Batch", true)}><Plus size={16} /> Buat batch</Button>
        </header>
        {batchGroups.length ? batchGroups.map((month) => (
          <section className="lapak-batch-month" key={month.key || "no-date"}>
            <h3>{month.label} <small>{month.items.length} batch</small></h3>
            {month.days.flatMap((day) => day.items).map((batch) => (
              <button className="lapak-batch-line" type="button" key={batch.id} onClick={() => openBatch(batch.id)}>
                <span><b>{batch.batchNumber}</b><small>{batch.notes || "Tanpa catatan"}</small></span>
                <span><small>Pendapatan</small>{money(commissions.filter((item) => item.batchId === batch.id).reduce((sum, item) => sum + item.amount, 0))}</span>
                <span><small>Biaya</small>{money(expenses.filter((item) => item.batchId === batch.id).reduce((sum, item) => sum + item.amount, 0))}</span>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            ))}
          </section>
        )) : <p className="lapak-tile-empty">Belum ada transaksi batch pada periode ini.</p>}
      </section>
    </div>
  );
}

function ProfitBars({ days }: { days: DailyLapakTotal[] }) {
  const max = Math.max(1, ...days.map(({ profit }) => Math.abs(profit)));
  const hasLoss = days.some(({ profit }) => profit < 0);
  return (
    <ul className="lapak-profit-bars" aria-label="Profit harian selama 7 hari" data-has-loss={hasLoss}>
      {days.map(({ date, profit }) => (
        <li key={date} title={`${dayMonthLabel(date)}: ${money(profit)}`}>
          <span className="sr-only">{dayMonthLabel(date)}: {money(profit)}</span>
          <div className="lapak-bar-track" aria-hidden="true">
            <span className="lapak-bar-up">{profit >= 0 && <i style={{ height: profit === 0 ? "3px" : `${(profit / max) * 100}%` }} />}</span>
            {hasLoss && <span className="lapak-bar-down">{profit < 0 && <i style={{ height: `${(-profit / max) * 100}%` }} />}</span>}
          </div>
          <small aria-hidden="true">{Number(date.slice(-2))}</small>
        </li>
      ))}
    </ul>
  );
}
