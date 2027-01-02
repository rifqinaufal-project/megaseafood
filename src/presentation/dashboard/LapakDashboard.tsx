"use client";

import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  Plus,
  TrendingUp,
  Truck,
  WalletCards,
} from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/src/components/ui/tooltip";
import { useState } from "react";
import { DashboardMonthPicker } from "./components/DashboardMonthPicker";
import {
  formatRupiah,
  today,
  type BusinessState,
} from "@/src/domain/business-state";
import {
  dailyLapakTotals,
  lapakLedgerBalance,
  topProfitBatches,
} from "@/src/domain/lapak-dashboard";
import { buildDashboardBars, type DashboardBar } from "@/src/domain/dashboard-bars";
import {
  LAPAK_PERIODS,
  dayMonthLabel,
  inRange,
  periodRange,
  type DateRange,
  type LapakPeriod,
} from "@/src/domain/lapak-periods";
import type { NavigateTarget } from "./shell/dashboard-navigation-context";

const money = (amount: number) => `Rp ${formatRupiah(amount)}`;

type Activity = {
  id: string;
  date: string;
  title: string;
  detail: string;
  amount: number;
  tone: "positive" | "negative" | "neutral";
};

/** Minimal, decision-oriented overview for Lapak. */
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
  const currentDate = today();
  const [month, setMonth] = useState(() => currentDate.slice(0, 7));
  const anchor = period === "Bulanan" ? `${month}-01` : currentDate;
  const range = periodRange(period, anchor);
  const inPeriod = (date: string) => inRange(date, range);
  const commissions = business.commissions.filter((item) =>
    inPeriod(item.date),
  );
  const sourcings = business.sourcings.filter((item) => inPeriod(item.date));
  const expenses = business.lapakExpenses.filter((item) => inPeriod(item.date));
  const sales = business.lapakSales.filter((item) => inPeriod(item.date));
  const income = commissions.reduce((sum, item) => sum + item.amount, 0);
  const billBalance = lapakLedgerBalance(sales);
  const expenseTotal = expenses.reduce((sum, item) => sum + item.amount, 0);
  const sourcingTotal = sourcings.reduce((sum, item) => sum + item.total, 0);
  const netProfit = income - expenseTotal;
  const batchIds = [
    ...new Set([...commissions, ...expenses].map((item) => item.batchId)),
  ];
  const dailyTotals = dailyLapakTotals(business, anchor, 7, range);
  const profitBars = buildDashboardBars(
    dailyTotals.map(({ date, income, cost, profit }) => ({ date, revenue: income, cost, profit })),
    period,
    range,
  );
  const topBatches = topProfitBatches(business.batches, commissions, expenses);
  const recentActivities = buildActivities(business, range);
  const trackedBatches = business.batches.filter((batch) =>
    batchIds.includes(batch.id),
  );
  const openBatch = (id: string) =>
    onNavigate("lapak", "Batch", false, undefined, id);

  const stats = [
    {
      label: "Pendapatan Komisi",
      value: income,
      detail: `${commissions.length} catatan komisi`,
      icon: ArrowDownLeft,
      action: undefined,
      actionLabel: undefined,
    },
    {
      label: "Total biaya",
      value: expenseTotal,
      detail: `${expenses.length} pengeluaran`,
      icon: ArrowUpRight,
      action: undefined,
      actionLabel: undefined,
    },
    {
      label: "Profit bersih",
      value: netProfit,
      detail: `${batchIds.length} batch terlibat`,
      icon: TrendingUp,
      action: undefined,
      actionLabel: undefined,
    },
    {
      label: "Buku Tagihan",
      value: billBalance,
      detail: period === "Semua" ? "Saldo semua periode" : "Selisih kredit dan debit periode ini",
      icon: WalletCards,
      action: () => onNavigate("lapak", "Tagihan"),
      actionLabel: "Buka Buku Tagihan",
    },
    {
      label: "Pengadaan",
      value: sourcingTotal,
      detail: `${sourcings.length} catatan`,
      icon: Truck,
      action: () => onNavigate("lapak", "Pengadaan"),
      actionLabel: "Lihat pengadaan",
    },
  ];

  return (
    <div className="lapak-overview lapak-dashboard-overview lapak-minimal-dashboard">
      <header className="lapak-minimal-header">
        <div className="lapak-overview-intro">
          <span className="lapak-eyebrow">Lapak / Ringkasan</span>
          <h1>Dashboard Lapak</h1>
        </div>
        <div className="lapak-minimal-header-actions">
          <div className="lapak-period-control">
            <div
              className="lapak-overview-periods"
              role="group"
              aria-label="Periode dashboard Lapak"
            >
              {LAPAK_PERIODS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={option === period}
                  onClick={() => onPeriodChange(option)}
                >
                  {option}
                </button>
              ))}
            </div>
            {period === "Bulanan" && <DashboardMonthPicker value={month} onChange={setMonth} />}
          </div>
          <Button
            className="lapak-primary-action"
            type="button"
            onClick={() => onNavigate("lapak", "Batch", true)}
          >
            <Plus size={16} /> Buat batch
          </Button>
        </div>
      </header>

      <section
        className="lapak-minimal-kpis lapak-bento-metrics"
        aria-label="Ringkasan keuangan Lapak"
      >
        {stats.map(
          ({ label, value, detail, icon: Icon, action, actionLabel }) => (
            <article className="lapak-tile lapak-kpi" key={label}>
              <div className="lapak-kpi-head">
                <span className="lapak-tile-icon">
                  <Icon size={17} aria-hidden="true" />
                </span>
                <span className="lapak-kpi-label">{label}</span>
              </div>
              <strong className="lapak-kpi-value">{money(value)}</strong>
              <div className="lapak-kpi-footer">
                <span className="lapak-kpi-detail">{detail}</span>
                {action && actionLabel && (
                  <button
                    className="lapak-kpi-action"
                    type="button"
                    onClick={action}
                  >
                    {actionLabel} <ArrowUpRight size={13} aria-hidden="true" />
                  </button>
                )}
              </div>
            </article>
          ),
        )}
      </section>

      <div className="lapak-minimal-grid">
        <section className="lapak-tile lapak-minimal-profit-card lapak-trend">
          <header className="lapak-minimal-section-heading">
            <div>
              <span className="lapak-section-kicker">Performa</span>
              <h2>Profit bersih</h2>
            </div>
            <strong
              className={netProfit < 0 ? "lapak-loss" : "lapak-gain"}
            >
              {money(netProfit)}
            </strong>
          </header>
          <div className="lapak-minimal-profit-meta">
            <span>Komisi dikurangi biaya</span>
            <span>
              {dailyTotals.filter((day) => day.income || day.cost).length} hari
              tercatat
            </span>
          </div>
          <ProfitBars bars={profitBars} period={period} />
        </section>

        <section
          className="lapak-tile lapak-minimal-activity-card"
          aria-label="Aktivitas terbaru"
        >
          <header className="lapak-minimal-section-heading">
            <div>
              <span className="lapak-section-kicker">Terbaru</span>
              <h2>Aktivitas terbaru</h2>
            </div>
          </header>
          {recentActivities.length ? (
            <ul className="lapak-minimal-activity-list">
              {recentActivities.map((activity) => (
                <li key={activity.id}>
                  <span
                    className={`lapak-activity-dot is-${activity.tone}`}
                    aria-hidden="true"
                  />
                  <span>
                    <b>{activity.title}</b>
                    <small>
                      {activity.detail} · {dayMonthLabel(activity.date)}
                    </small>
                  </span>
                  <strong
                    className={
                      activity.tone === "negative"
                        ? "lapak-loss"
                        : activity.tone === "positive"
                          ? "lapak-gain"
                          : undefined
                    }
                  >
                    {money(activity.amount)}
                  </strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="lapak-tile-empty">
              Belum ada aktivitas pada periode ini.
            </p>
          )}
        </section>
      </div>

      <section className="lapak-tile lapak-minimal-batches-card lapak-batch-overview">
        <header className="lapak-minimal-section-heading">
          <div>
            <span className="lapak-section-kicker">Batch</span>
            <h2>Batch yang perlu diperhatikan</h2>
          </div>
          <button
            className="lapak-text-action"
            type="button"
            onClick={() => onNavigate("lapak", "Batch")}
          >
            Lihat semua <ChevronRight size={15} />
          </button>
        </header>
        {topBatches.length ? (
          <div className="lapak-minimal-batch-list">
            {topBatches.slice(0, 5).map(({ batch, profit }, index) => (
              <button
                className="lapak-minimal-batch-row"
                type="button"
                key={batch.id}
                onClick={() => openBatch(batch.id)}
              >
                <span className="lapak-rank">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span>
                  <b>{batch.batchNumber}</b>
                  <small>{batch.notes || "Tanpa catatan"}</small>
                </span>
                <span>
                  <small>Profit</small>
                  <strong className={profit < 0 ? "lapak-loss" : "lapak-gain"}>
                    {money(profit)}
                  </strong>
                </span>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            ))}
          </div>
        ) : (
          <p className="lapak-tile-empty">
            Belum ada batch dengan komisi atau biaya pada periode ini.
          </p>
        )}
        <span className="sr-only">{trackedBatches.length} batch terlibat.</span>
      </section>

      <section className="lapak-tile lapak-minimal-daily-card lapak-daily-overview">
        <header className="lapak-minimal-section-heading">
          <div>
            <span className="lapak-section-kicker">Rincian</span>
            <h2>Total harian</h2>
          </div>
        </header>
        {dailyTotals.some((day) => day.income || day.cost) ? (
          <div
            className="lapak-daily-scroll"
            tabIndex={0}
            role="region"
            aria-label="Tabel total harian"
          >
            <table>
              <thead>
                <tr>
                  {["Tanggal", "Komisi", "Biaya", "Profit"].map((label) => (
                    <th key={label} scope="col">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {dailyTotals.map((day) => (
                  <tr key={day.date}>
                    <th scope="row">{dayMonthLabel(day.date)}</th>
                    <td>{money(day.income)}</td>
                    <td>{money(day.cost)}</td>
                    <td
                      className={
                        day.profit < 0
                          ? "lapak-loss"
                          : day.profit > 0
                            ? "lapak-gain"
                            : undefined
                      }
                    >
                      {money(day.profit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="lapak-tile-empty">
             Belum ada transaksi dalam {period === "Semua" ? "data ini" : "periode ini"}.
          </p>
        )}
      </section>
    </div>
  );
}

function buildActivities(
  business: BusinessState,
  range: DateRange | null,
): Activity[] {
  const activities: Activity[] = [
    ...business.commissions
      .filter((item) => inRange(item.date, range))
      .map((item) => ({
        id: `commission-${item.id}`,
        date: item.date,
        title: "Komisi diterima",
        detail: item.partner || "Partner",
        amount: item.amount,
        tone: "positive" as const,
      })),
    ...business.lapakExpenses
      .filter((item) => inRange(item.date, range))
      .map((item) => ({
        id: `expense-${item.id}`,
        date: item.date,
        title: "Pengeluaran dicatat",
        detail: item.expenseName || "Biaya operasional",
        amount: item.amount,
        tone: "negative" as const,
      })),
    ...business.sourcings
      .filter((item) => inRange(item.date, range))
      .map((item) => ({
        id: `sourcing-${item.id}`,
        date: item.date,
        title: "Pengadaan dicatat",
        detail: item.name || item.type || "Pengadaan",
        amount: item.total,
        tone: "neutral" as const,
      })),
  ];
  return activities
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
    .slice(0, 5);
}

/** Show one profit column per bucket and keep the exact values in its tooltip. */
function ProfitBars({ bars, period }: { bars: DashboardBar[]; period: LapakPeriod }) {
  if (!bars.length) return <p className="lapak-tile-empty">Belum ada data profit pada periode ini.</p>;
  const max = Math.max(1, ...bars.map(({ profit }) => Math.abs(profit)));
  const chartLabel = period === "Semua" || period === "Bulanan" ? "Tren profit" : "Profit harian";
  return (
    <ul
      className="lapak-profit-bars"
      aria-label={`${chartLabel} ${period.toLowerCase()}`}
      style={{ gridTemplateColumns: `repeat(${bars.length}, minmax(0, 1fr))` }}
    >
      {bars.map(({ from, label, rangeLabel, revenue, cost, profit }) => (
        <Tooltip key={from}>
          <TooltipTrigger render={<li tabIndex={0} />} aria-label={`${rangeLabel}: ${money(profit)}`}>
            <div className="lapak-profit-bar-row">
              <strong
                className={`lapak-profit-bar-value ${profit < 0 ? "lapak-loss" : profit > 0 ? "lapak-gain" : ""}`}
              >
                {money(profit)}
              </strong>
              <div className="lapak-bar-track" aria-hidden="true">
                <span
                  className={`lapak-bar-fill ${profit < 0 ? "is-negative" : ""}`}
                  style={{
                    height: `${profit === 0 ? 4 : Math.max(8, (Math.abs(profit) / max) * 100)}%`,
                  }}
                />
              </div>
              <span className="lapak-profit-date">{label}</span>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <div className="grid gap-1 tabular-nums">
              <strong>{rangeLabel}</strong>
              <span>Komisi: {money(revenue)}</span>
              <span>Biaya: {money(cost)}</span>
              <span>Profit: {money(profit)}</span>
            </div>
          </TooltipContent>
        </Tooltip>
      ))}
    </ul>
  );
}
