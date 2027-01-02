"use client";

import { useMemo, useState, type ReactNode } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, ArrowUpDown, ChevronRight, Download, Plus, ReceiptText, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/src/components/ui/tooltip";
import { buildDashboardBars, type DashboardBar } from "@/src/domain/dashboard-bars";
import type { Module } from "@/src/domain/dashboard";
import type { BusinessState, Invoice, InvoiceDirectCost, Receipt, SalesChannel } from "@/src/domain/business-state";
import { today } from "@/src/domain/business-state";
import {
  effectiveInvoiceStatus,
  invoiceCostTotal,
  invoiceDirectCostTotal,
  invoiceScaleMargin,
  invoiceStatusLabel,
  invoiceTransactionProfit,
} from "@/src/domain/invoice";
import { directCostLabel } from "@/src/domain/settings";
import type { LapakPeriod } from "@/src/domain/lapak-periods";
import {
  buildRestoReport,
  periodRange,
  reportPeriods,
  supplierBillStatus,
  supplierPayableSummary,
  type DailyPoint,
  type ReportPeriod,
  type SupplierBillStatus,
} from "@/src/domain/resto-reports";
import { Cell, PageHead, RestoPrimaryButton, Tabs, downloadCsv, money, type Notify } from "@/src/presentation/dashboard/resto-ui";
import { DashboardMonthPicker } from "./components/DashboardMonthPicker";

const percent = (value: number) => `${value.toFixed(1).replace(".", ",")}%`;
const compact = (value: number) => {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(1).replace(".", ",")}M`;
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(1).replace(".", ",")}jt`;
  if (abs >= 1e3) return `${sign}${Math.round(abs / 1e3)}rb`;
  return `${sign}${Math.round(abs)}`;
};
const dayLabel = (date: string) => date.slice(8, 10);

function PeriodSwitcher({ value, onChange }: { value: ReportPeriod; onChange: (value: ReportPeriod) => void }) {
  return (
    <div className="period-switcher" role="tablist" aria-label="Pilih periode laporan">
      {reportPeriods.map((item) => (
        <button key={item.value} type="button" role="tab" aria-selected={value === item.value} className={value === item.value ? "active" : ""} onClick={() => onChange(item.value)}>
          {item.label}
        </button>
      ))}
    </div>
  );
}

function Metric({
  title,
  value,
  icon,
  change,
  changeLabel,
  detail,
  tone,
  internal,
  onClick,
}: {
  title: string;
  value: string;
  icon?: ReactNode;
  change?: number | null;
  changeLabel?: string;
  detail?: string;
  tone?: "warn" | "danger";
  internal?: boolean;
  onClick?: () => void;
}) {
  const body = (
    <>
      <div className="metric-head">
        <span>
          {title}
          {internal && <em className="internal-tag">Internal</em>}
        </span>
        {icon && <i className="metric-icon">{icon}</i>}
      </div>
      <strong className={tone ? `stat-${tone}` : undefined}>{value}</strong>
      {detail && <small className="metric-detail">{detail}</small>}
      {change !== undefined && change !== null && (
        <small className={`metric-change ${change > 0 ? "up" : change < 0 ? "down" : ""}`}>
          {change > 0 ? <TrendingUp size={13} /> : change < 0 ? <TrendingDown size={13} /> : null}
          {change > 0 ? "+" : ""}
          {percent(change)} {changeLabel}
        </small>
      )}
    </>
  );
  return onClick ? (
    <button type="button" className="resource-stat metric-card is-link" onClick={onClick}>{body}</button>
  ) : (
    <div className="resource-stat metric-card">{body}</div>
  );
}

function RevenueBars({ data, label }: { data: DailyPoint[]; label: string }) {
  const max = Math.max(1, ...data.map((item) => item.revenue));
  return (
    data.length === 0 ? (
      <div className="empty-state">Belum ada penjualan pada periode {label.toLowerCase()}.</div>
    ) : (
      <div className="mini-bars" role="img" aria-label={`Grafik penjualan harian ${label}`} style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}>
        {data.map((item) => (
          <div key={item.date} className="mini-bar" title={`${item.date}: ${money(item.revenue)} · ${item.orders} order`}>
            <span className="mini-bar-value">{compact(item.revenue)}</span>
            <i style={{ height: `${Math.max(4, (item.revenue / max) * 100)}%` }} />
            <small>{dayLabel(item.date)}</small>
          </div>
        ))}
      </div>
    )
  );
}

function SalesChart({ data, label }: { data: DailyPoint[]; label: string }) {
  return (
    <section className="panel chart-card resto-report-sales-chart">
      <div className="panel-heading">
        <div>
          <p className="chart-kicker">Penjualan harian</p>
          <h2 className="chart-title">{label}</h2>
        </div>
        <small>{data.length ? `${data.length} hari tercatat` : "Belum ada data"}</small>
      </div>
      <RevenueBars data={data} label={label} />
    </section>
  );
}

function RestoHorizontalBars({
  data,
  label,
  metric,
}: {
  data: DailyPoint[];
  label: string;
  metric: "revenue" | "profit";
}) {
  const values = data.map((item) => metric === "revenue" ? item.revenue : item.profit);
  const max = Math.max(1, ...values.map((value) => Math.abs(value)));
  if (data.length === 0) {
    return <div className="lapak-tile-empty">Belum ada data {metric === "revenue" ? "pendapatan" : "laba"} pada periode ini.</div>;
  }
  return (
    <div className="resto-dashboard-bars" role="list" aria-label={`Grafik ${metric === "revenue" ? "pendapatan" : "profit"} harian ${label}`}>
      {data.map((item) => {
        const value = metric === "revenue" ? item.revenue : item.profit;
        return (
          <div className="resto-dashboard-bar-row" role="listitem" key={item.date} aria-label={`${item.date}: ${money(value)}`}>
            <span>{item.date.slice(5)}</span>
            <div className="resto-dashboard-bar-track" aria-hidden="true">
              <i className={value < 0 ? "is-negative" : undefined} style={{ width: `${value === 0 ? 3 : Math.max(8, (Math.abs(value) / max) * 100)}%` }} />
            </div>
            <strong className={value < 0 ? "text-danger" : value > 0 ? "text-success" : undefined}>{money(value)}</strong>
          </div>
        );
      })}
    </div>
  );
}

function DashboardMetric({
  title,
  value,
  detail,
  icon,
  onClick,
}: {
  title: string;
  value: string;
  detail: string;
  icon: ReactNode;
  onClick: () => void;
}) {
  return (
    <button className="lapak-tile lapak-kpi resto-dashboard-stat" type="button" onClick={onClick}>
      <span className="lapak-kpi-head">
        <span className="lapak-tile-icon">{icon}</span>
        <span className="lapak-kpi-label">{title}</span>
      </span>
      <strong className="lapak-kpi-value">{value}</strong>
      <span className="lapak-kpi-footer"><span className="lapak-kpi-detail">{detail}</span></span>
    </button>
  );
}

function ProfitChart({ data, label, dashboard = false }: { data: DailyPoint[]; label: string; dashboard?: boolean }) {
  if (dashboard) {
    return (
      <section className="lapak-tile resto-profit-chart">
        <header className="lapak-section-heading">
          <div>
            <span className="lapak-section-kicker">Profit harian</span>
            <h2>Tren profit</h2>
            <p>Laba setelah HPP dan biaya langsung</p>
          </div>
          <span className="lapak-chart-hint">Nilai per hari</span>
        </header>
        <RestoHorizontalBars data={data} label={label} metric="profit" />
      </section>
    );
  }
  const width = 520;
  const height = 170;
  const pad = 14;
  const profits = data.map((item) => item.profit);
  const low = Math.min(0, ...profits);
  const high = Math.max(1, ...profits);
  const span = high - low || 1;
  const x = (index: number) => (data.length === 1 ? width / 2 : pad + (index / (data.length - 1)) * (width - pad * 2));
  const y = (value: number) => height - pad - ((value - low) / span) * (height - pad * 2);
  const points = data.map((item, index) => `${x(index)},${y(item.profit)}`).join(" ");
  const margins = data.map((item) => (item.revenue > 0 ? (item.profit / item.revenue) * 100 : 0));
  const marginLow = Math.min(0, ...margins);
  const marginSpan = (Math.max(1, ...margins) - marginLow) || 1;
  const marginPoints = margins.map((value, index) => `${x(index)},${height - pad - ((value - marginLow) / marginSpan) * (height - pad * 2)}`).join(" ");
  return (
    <section className={dashboard ? "lapak-tile resto-profit-chart" : "panel chart-card"}>
      <p className="chart-kicker">Laba Bersih &amp; Margin</p>
      <h2 className="chart-title">{label}</h2>
      {data.length === 0 ? (
        <div className="empty-state">Belum ada data laba pada periode ini.</div>
      ) : (
        <>
          <svg className="line-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Grafik laba bersih dan margin" preserveAspectRatio="none">
            <line x1={pad} x2={width - pad} y1={y(0)} y2={y(0)} className="line-zero" />
            {data.length > 1 && <polyline points={marginPoints} className="line-margin" fill="none" />}
            {data.length > 1 && <polyline points={points} className="line-profit" fill="none" />}
            {data.map((item, index) => (
              <circle key={item.date} cx={x(index)} cy={y(item.profit)} r={4} className="line-dot">
                <title>{`${item.date}: laba ${money(item.profit)} · margin ${percent(margins[index])}`}</title>
              </circle>
            ))}
          </svg>
          <div className="line-axis">
            <span>{data[0].date.slice(5)}</span>
            <span>{data.at(-1)!.date.slice(5)}</span>
          </div>
          <div className="chart-legend">
            <span><i className="legend-dark" /> Laba bersih</span>
            <span><i className="legend-amber" /> Margin</span>
          </div>
        </>
      )}
    </section>
  );
}

function Row({ label, value, tone, internal, strong }: { label: string; value: string; tone?: string; internal?: boolean; strong?: boolean }) {
  return (
    <div className="summary-row">
      <span>
        {label}
        {internal && <em className="internal-tag">Int</em>}
      </span>
      <b className={`${tone ?? ""}${strong ? " strong" : ""}`.trim() || undefined}>{value}</b>
    </div>
  );
}

type Navigate = (module: Module, page: string, openForm?: boolean, invoiceId?: string) => void;

/** Display the selected period in one row without dropping historical totals. */
function RestoMinimalChart({
  bars,
  label,
  metric,
}: {
  bars: DashboardBar[];
  label: string;
  metric: "revenue" | "profit";
}) {
  if (!bars.length) {
    return <p className="lapak-tile-empty">Belum ada data {metric === "revenue" ? "pendapatan" : "profit"} pada periode ini.</p>;
  }
  const max = Math.max(1, ...bars.map((bar) => Math.abs(bar[metric])));
  return (
    <div
      className="resto-minimal-chart"
      role="list"
      aria-label={`Grafik ${metric === "revenue" ? "pendapatan" : "profit"} ${label}`}
      style={{ gridTemplateColumns: `repeat(${bars.length}, minmax(0, 1fr))` }}
    >
      {bars.map((bar) => {
        const value = bar[metric];
        const height = value === 0 ? 4 : Math.max(8, (Math.abs(value) / max) * 100);
        return (
          <Tooltip key={bar.from}>
            <TooltipTrigger
              render={<div role="listitem" tabIndex={0} />}
              className="resto-minimal-chart-item"
              aria-label={`${bar.rangeLabel}: ${money(value)}`}
            >
              <strong className={value < 0 ? "text-danger" : value > 0 ? "text-success" : undefined}>{compact(value)}</strong>
              <div className="resto-minimal-chart-track" aria-hidden="true">
                <i className={value < 0 ? "is-negative" : undefined} style={{ height: `${height}%` }} />
              </div>
              <small>{bar.label}</small>
            </TooltipTrigger>
            <TooltipContent>{bar.rangeLabel}: {money(value)}</TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}

export function RestoDashboardPage({ business, channel = "RESTAURANT", onNavigate }: { business: BusinessState; channel?: SalesChannel; onNavigate: Navigate }) {
  const [period, setPeriod] = useState<ReportPeriod>("30d");
  const asOf = today();
  const [month, setMonth] = useState(() => asOf.slice(0, 7));
  const report = useMemo(() => buildRestoReport(business, period, asOf, channel, period === "30d" ? month : undefined), [business, period, asOf, channel, month]);
  const labels: Record<ReportPeriod, LapakPeriod> = { "1d": "Harian", "7d": "Mingguan", "30d": "Bulanan", all: "Semua" };
  const { start, end } = periodRange(period, report.anchor, month);
  const chartBars = buildDashboardBars(report.daily, labels[period], period === "all" ? null : { from: start, to: end });
  const dailyChart = period === "1d" || period === "7d";
  const targetModule = channel === "ONLINE" ? "online" : "resto";
  const m = report.metrics;
  const outstanding = report.invoices
    .filter((item) => item.outstandingAmount > 0)
    .sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999"));
  const recentInvoices = [...report.invoices].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  const lowStock = business.products.filter((item) => item.status === "ACTIVE" && item.trackStock !== false && item.stockBalance <= item.minimumStock);
  const costTotal = report.expenseByCategory.reduce((sum, item) => sum + item.amount, 0);

  return (
    <div className="lapak-overview resto-dashboard resto-dashboard-overview resto-minimal-dashboard">
      <header className="resto-minimal-header">
        <div className="lapak-overview-intro">
          <span className="lapak-eyebrow">{channel === "ONLINE" ? "Online" : "Resto"} / Ringkasan</span>
          <h1>Dashboard {channel === "ONLINE" ? "Online" : "Resto"}</h1>
        </div>
        <div className="resto-minimal-actions">
          <div className="lapak-period-control">
            <div className="lapak-overview-periods" role="group" aria-label="Periode dashboard Resto">
              {reportPeriods.map((item) => (
                <button key={item.value} type="button" aria-pressed={period === item.value} onClick={() => setPeriod(item.value)}>{labels[item.value]}</button>
              ))}
            </div>
            {period === "30d" && <DashboardMonthPicker value={month} onChange={setMonth} />}
          </div>
          <Button variant="outline" className="min-h-10 rounded-full" type="button" onClick={() => onNavigate(targetModule, "Laporan")}>Lihat laporan</Button>
          <RestoPrimaryButton type="button" onClick={() => onNavigate(targetModule, channel === "ONLINE" ? "Pesanan" : "Invoice", true)}><Plus size={16} /> {channel === "ONLINE" ? "Buat pesanan" : "Buat invoice"}</RestoPrimaryButton>
        </div>
      </header>

      <section className="lapak-bento-metrics resto-minimal-kpis" aria-label="Metrik utama resto">
         <DashboardMetric title={channel === "ONLINE" ? "Pesanan" : "Order"} value={String(m.orders)} detail={m.ordersChange == null ? "Pada periode ini" : `${m.ordersChange > 0 ? "+" : ""}${percent(m.ordersChange)} vs periode lalu`} icon={<ReceiptText size={17} aria-hidden="true" />} onClick={() => onNavigate(targetModule, channel === "ONLINE" ? "Pesanan" : "Invoice")} />
         <DashboardMetric title="Pendapatan" value={money(m.revenue)} detail={m.revenueChange == null ? "Belum ada pembanding" : `${m.revenueChange > 0 ? "+" : ""}${percent(m.revenueChange)} vs periode lalu`} icon={<ArrowDown size={17} aria-hidden="true" />} onClick={() => onNavigate(targetModule, "Laporan")} />
         <DashboardMetric title="Laba bersih" value={money(m.netProfit)} detail={`Margin ${percent(m.netMargin)}`} icon={<TrendingUp size={17} aria-hidden="true" />} onClick={() => onNavigate(targetModule, "Laporan")} />
         {channel === "ONLINE" ? (
           <DashboardMetric title="Pesanan lunas" value={String(m.orders)} detail="Semua pesanan dibayar di muka" icon={<Wallet size={17} aria-hidden="true" />} onClick={() => onNavigate(targetModule, "Pesanan")} />
         ) : (
           <DashboardMetric title="Piutang" value={money(m.receivables)} detail={`${m.receivableCount} invoice periode ini · sisa saat ini`} icon={<Wallet size={17} aria-hidden="true" />} onClick={() => onNavigate(targetModule, "Pembayaran")} />
         )}
      </section>

      <div className="resto-minimal-top-grid">
        <section className="lapak-tile resto-minimal-chart-card">
          <header className="resto-minimal-section-heading">
            <div><span className="lapak-section-kicker">Pendapatan</span><h2>{dailyChart ? "Penjualan harian" : "Tren penjualan"}</h2><p>{report.label} · {report.daily.length ? `${report.daily.length} hari tercatat` : "Belum ada transaksi"}</p></div>
             <button className="resto-minimal-total-link" type="button" onClick={() => onNavigate(targetModule, "Laporan")}>{money(m.revenue)}</button>
          </header>
          <div className="resto-minimal-chart-meta"><span>Total pendapatan</span>{m.revenueChange == null ? <small>Tanpa pembanding</small> : <small className={`metric-change ${m.revenueChange > 0 ? "up" : m.revenueChange < 0 ? "down" : ""}`}>{m.revenueChange > 0 ? "+" : ""}{percent(m.revenueChange)} vs periode lalu</small>}</div>
          <RestoMinimalChart bars={chartBars} label={report.label} metric="revenue" />
        </section>

        <section className="lapak-tile resto-minimal-summary-card">
          <header className="resto-minimal-section-heading"><div><span className="lapak-section-kicker">Keuangan</span><h2>Laba bersih</h2><p>Setelah HPP, biaya langsung, dan operasional</p></div><em className="internal-tag">Internal</em></header>
          <strong className={`resto-minimal-profit-value ${m.netProfit < 0 ? "text-danger" : "text-success"}`}>{money(m.netProfit)}</strong>
          <div className="resto-minimal-margin"><span>Margin bersih</span><b>{percent(m.netMargin)}</b></div>
          <div className="resto-minimal-breakdown">
            <Row label="Pendapatan" value={money(m.revenue)} />
            <Row label="HPP produk" value={money(m.hpp)} internal />
            <Row label="Biaya internal" value={money(m.directCosts)} internal />
            <Row label="Operasional" value={money(m.operatingExpenses)} internal />
          </div>
        </section>
      </div>

      <div className="resto-minimal-lower-grid">
        <section className="lapak-tile resto-minimal-chart-card resto-minimal-profit-card">
          <header className="resto-minimal-section-heading"><div><span className="lapak-section-kicker">Profit</span><h2>{dailyChart ? "Profit harian" : "Tren profit"}</h2><p>Laba setelah HPP, biaya langsung, dan operasional</p></div><strong className={m.netProfit < 0 ? "text-danger" : "text-success"}>{money(m.netProfit)}</strong></header>
          <RestoMinimalChart bars={chartBars} label={report.label} metric="profit" />
        </section>
        {channel === "ONLINE" && <section className="lapak-tile resto-minimal-stock-card">
          <header className="resto-minimal-section-heading"><div><span className="lapak-section-kicker">Persediaan saat ini · semua periode</span><h2>Stok yang perlu dipantau</h2><p>{lowStock.length ? `${lowStock.length} produk di bawah minimum` : "Semua stok aman"}</p></div><span className="lapak-tile-icon"><Wallet size={17} aria-hidden="true" /></span></header>
          <strong className="resto-minimal-stock-value">{money(m.inventoryValue)}</strong>
          {lowStock.length ? <ul className="resto-minimal-stock-list">{lowStock.slice(0, 4).map((item) => <li key={item.id}><span>{item.name}</span><b>{item.stockBalance} {item.unit}<small> / min. {item.minimumStock}</small></b></li>)}</ul> : <p className="lapak-tile-empty">{business.products.some((item) => item.status === "ACTIVE" && item.trackStock !== false) ? "Semua stok berada di atas minimum." : "Belum ada produk berstok."}</p>}
           <button className="resto-minimal-text-action" type="button" onClick={() => onNavigate(targetModule, "Stok")}>Kelola stok <ChevronRight size={15} /></button>
        </section>}
      </div>

      <section className="lapak-tile resto-minimal-operations">
        <header className="resto-minimal-section-heading"><div><span className="lapak-section-kicker">Operasional</span><h2>Yang perlu ditindaklanjuti</h2><p>{channel === "ONLINE" ? "Pesanan" : "Invoice"}, biaya, dan aktivitas terbaru untuk {report.label.toLowerCase()}.</p></div></header>
        <div className="resto-minimal-operation-grid">
           <section aria-labelledby="resto-minimal-invoices-title"><header><div><h3 id="resto-minimal-invoices-title">{channel === "ONLINE" ? "Pesanan terbaru" : "Invoice terbuka"}</h3><p>{channel === "ONLINE" ? `${report.invoices.length} pesanan pada periode ini` : `${money(m.receivables)} · ${m.overdueCount} jatuh tempo`}</p></div><button className="resto-minimal-text-action" type="button" onClick={() => onNavigate(targetModule, channel === "ONLINE" ? "Pesanan" : "Pembayaran")}>Lihat semua <ChevronRight size={15} /></button></header>{channel === "ONLINE" ? (recentInvoices.length ? <ul className="resto-minimal-operation-list">{recentInvoices.map((item) => <li key={item.id}><span><button className="text-link" type="button" onClick={() => onNavigate(targetModule, "Pesanan", false, item.id)}>{item.customerName}</button><small>{item.invoiceNumber} · {item.date}</small></span><b>{money(item.total)}<em className="status status-lunas">Lunas</em></b></li>)}</ul> : <p className="lapak-tile-empty">Belum ada pesanan pada periode ini.</p>) : (outstanding.length ? <ul className="resto-minimal-operation-list">{outstanding.slice(0, 4).map((item) => { const status = effectiveInvoiceStatus(item, asOf); return <li key={item.id}><span><button className="text-link" type="button" onClick={() => onNavigate(targetModule, "Invoice", false, item.id)}>{item.customerName}</button><small>{item.invoiceNumber} · {item.dueDate || "Tanpa jatuh tempo"}</small></span><b>{money(item.outstandingAmount)}<em className={`status status-${status === "OVERDUE" ? "danger" : status === "PARTIALLY_PAID" ? "tercatat" : "berjalan"}`}>{status === "OVERDUE" ? "Jatuh tempo" : invoiceStatusLabel(status)}</em></b></li>; })}</ul> : <p className="lapak-tile-empty">{report.invoices.length ? "Semua invoice sudah lunas." : "Belum ada invoice pada periode ini."}</p>)}</section>
          <section aria-labelledby="resto-minimal-costs-title"><header><div><h3 id="resto-minimal-costs-title">Biaya operasional</h3><p>{money(costTotal)} · {report.expenseByCategory.length} kategori</p></div><button className="resto-minimal-text-action" type="button" onClick={() => onNavigate(targetModule, "Pengeluaran")}>Lihat semua <ChevronRight size={15} /></button></header>{report.expenseByCategory.length ? <ul className="resto-minimal-cost-list">{report.expenseByCategory.slice(0, 4).map((item) => <li key={item.category}><div><span>{item.category}</span><b>{money(item.amount)}</b></div><div className="resto-minimal-cost-track"><i style={{ width: `${costTotal > 0 ? (item.amount / costTotal) * 100 : 0}%` }} /></div></li>)}</ul> : <p className="lapak-tile-empty">Belum ada pengeluaran pada periode ini.</p>}</section>
           <section aria-labelledby="resto-minimal-recent-title"><header><div><h3 id="resto-minimal-recent-title">{channel === "ONLINE" ? "Pesanan terbaru" : "Invoice terbaru"}</h3><p>{recentInvoices.length} {channel === "ONLINE" ? "pesanan" : "invoice"} terakhir</p></div><button className="resto-minimal-text-action" type="button" onClick={() => onNavigate(targetModule, channel === "ONLINE" ? "Pesanan" : "Invoice")}>Buka {channel === "ONLINE" ? "pesanan" : "invoice"} <ChevronRight size={15} /></button></header>{recentInvoices.length ? <ul className="resto-minimal-operation-list">{recentInvoices.map((item) => <li key={item.id}><span><button className="text-link" type="button" onClick={() => onNavigate(targetModule, channel === "ONLINE" ? "Pesanan" : "Invoice", false, item.id)}>{item.customerName}</button><small>{item.invoiceNumber} · {item.date}</small></span><b>{money(item.total)}</b></li>)}</ul> : <p className="lapak-tile-empty">Belum ada {channel === "ONLINE" ? "pesanan" : "invoice"}.</p>}</section>
        </div>
      </section>
    </div>
  );
}

// ───────────────────────── Laporan ─────────────────────────

type ReportTab = "sales" | "profit" | "internal" | "receivables" | "payables";
type SortState = { key: string; dir: "asc" | "desc" };

function useSort(initial: SortState) {
  const [sort, setSort] = useState<SortState>(initial);
  const toggle = (key: string) =>
    setSort((current) => (current.key === key ? { key, dir: current.dir === "asc" ? "desc" : "asc" } : { key, dir: "desc" }));
  return { sort, toggle };
}

function compareValues(a: string | number, b: string | number, dir: "asc" | "desc") {
  const result = typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b));
  return dir === "asc" ? result : -result;
}

function SortTable({
  columns,
  sort,
  onSort,
  empty,
  count,
  children,
}: {
  columns: { key?: string; label: string; right?: boolean }[];
  sort: SortState;
  onSort: (key: string) => void;
  empty: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <div className="table-wrap">
      <table className="resto-table report-table">
        <thead>
          <tr>
            {columns.map((column) => {
              const active = column.key === sort.key;
              const Icon = active ? (sort.dir === "desc" ? ArrowDown : ArrowUp) : ArrowUpDown;
              return (
                <th key={column.label} className={column.right ? "num" : undefined} aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}>
                  {column.key ? (
                    <button type="button" className="sort-button" onClick={() => onSort(column.key!)}>
                      {column.label}
                      <Icon size={12} className={active ? "on" : ""} />
                    </button>
                  ) : (
                    column.label
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
      {count === 0 && <div className="empty-state">{empty}</div>}
    </div>
  );
}

const billTone: Record<SupplierBillStatus, { label: string; tone: string }> = {
  OPEN: { label: "Belum lunas", tone: "diproses" },
  OVERDUE: { label: "Jatuh tempo", tone: "danger" },
  PAID: { label: "Lunas", tone: "lunas" },
  VERIFY: { label: "Perlu verifikasi", tone: "tercatat" },
  CANCELLED: { label: "Dibatalkan", tone: "nonaktif" },
};

export function RestoReportsPage({ business, channel = "RESTAURANT", onNotify, onNavigate }: { business: BusinessState; channel?: SalesChannel; onNotify: Notify; onNavigate: Navigate }) {
  const [tab, setTab] = useState<ReportTab>("sales");
  const [period, setPeriod] = useState<ReportPeriod>("30d");
  const asOf = today();
  const report = useMemo(() => buildRestoReport(business, period, asOf, channel), [business, period, asOf, channel]);
  const targetModule = channel === "ONLINE" ? "online" : "resto";
  const visibleTab: ReportTab = channel === "ONLINE" && tab === "receivables" ? "sales" : tab;
  const m = report.metrics;
  const customerName = (invoice: Invoice) => invoice.customerName;
  const supplierName = (receipt: Receipt) => business.suppliers.find((item) => item.id === receipt.supplierId)?.name ?? "Supplier dihapus";

  const salesSort = useSort({ key: "date", dir: "desc" });
  const receivableSort = useSort({ key: "due", dir: "asc" });
  const payableSort = useSort({ key: "due", dir: "asc" });
  const profitSort = useSort({ key: "date", dir: "desc" });
  const internalSort = useSort({ key: "date", dir: "desc" });

  const sales = [...report.invoices].sort((a, b) => {
    const pick: Record<string, (item: Invoice) => string | number> = {
      number: (item) => item.invoiceNumber,
      customer: customerName,
      date: (item) => item.date,
      revenue: (item) => item.total,
      hpp: invoiceCostTotal,
      direct: invoiceDirectCostTotal,
      profit: invoiceTransactionProfit,
      margin: (item) => (item.total > 0 ? invoiceTransactionProfit(item) / item.total : 0),
    };
    const get = pick[salesSort.sort.key] ?? pick.date;
    return compareValues(get(a), get(b), salesSort.sort.dir);
  });
  const profits = [...report.invoices].sort((a, b) => {
    const pick: Record<string, (item: Invoice) => string | number> = {
      number: (item) => item.invoiceNumber,
      customer: customerName,
      date: (item) => item.date,
      profit: (item) => invoiceTransactionProfit(item) - invoiceScaleMargin(item),
      scale: invoiceScaleMargin,
      paid: (item) => item.paidAmount,
      total: invoiceTransactionProfit,
    };
    const get = pick[profitSort.sort.key] ?? pick.date;
    return compareValues(get(a), get(b), profitSort.sort.dir);
  });
  type CostLine = { invoice: Invoice; cost: InvoiceDirectCost };
  const costLines: CostLine[] = report.invoices
    .flatMap((invoice) => (invoice.directCosts ?? []).map((cost) => ({ invoice, cost })))
    .sort((a, b) => {
      const pick: Record<string, (item: CostLine) => string | number> = {
        number: (item) => item.invoice.invoiceNumber,
        customer: (item) => item.invoice.customerName,
        date: (item) => item.invoice.date,
        category: (item) => directCostLabel(item.cost.category),
        name: (item) => item.cost.name,
        amount: (item) => item.cost.amount,
      };
      const get = pick[internalSort.sort.key] ?? pick.date;
      return compareValues(get(a), get(b), internalSort.sort.dir);
    });
  const unpaid = report.invoices
    .filter((item) => item.outstandingAmount > 0)
    .sort((a, b) => {
      const pick: Record<string, (item: Invoice) => string | number> = {
        number: (item) => item.invoiceNumber,
        customer: customerName,
        date: (item) => item.date,
        due: (item) => item.dueDate || "9999-12-31",
        total: (item) => item.total,
        paid: (item) => item.paidAmount,
        remaining: (item) => item.outstandingAmount,
        status: (item) => effectiveInvoiceStatus(item, asOf),
      };
      const get = pick[receivableSort.sort.key] ?? pick.due;
      return compareValues(get(a), get(b), receivableSort.sort.dir);
    });
  const bills = report.receipts
    .filter((item) => item.status === "POSTED")
    .sort((a, b) => {
      const pick: Record<string, (item: Receipt) => string | number> = {
        number: (item) => item.receiptNumber,
        supplier: supplierName,
        due: (item) => item.dueDate || "9999-12-31",
        total: (item) => item.subtotal,
        remaining: (item) => Math.max(0, item.subtotal - (item.paidAmount ?? 0)),
        status: (item) => supplierBillStatus(item, asOf),
      };
      const get = pick[payableSort.sort.key] ?? pick.due;
      return compareValues(get(a), get(b), payableSort.sort.dir);
    });
  const payables = supplierPayableSummary(report.receipts, asOf);

  const exportCurrent = () => {
    if (visibleTab === "sales") {
      downloadCsv(channel === "ONLINE" ? "laporan-pesanan" : "laporan-penjualan", [channel === "ONLINE" ? "Nomor Pesanan" : "Nomor", channel === "ONLINE" ? "Pelanggan" : "Restoran", "Tanggal", "Pendapatan", "HPP", "Biaya Internal", "Laba", "Margin"], sales.map((item) => [item.invoiceNumber, item.customerName, item.date, item.total, invoiceCostTotal(item), invoiceDirectCostTotal(item), invoiceTransactionProfit(item), item.total > 0 ? Number(((invoiceTransactionProfit(item) / item.total) * 100).toFixed(2)) : 0]));
    } else if (visibleTab === "profit") {
      downloadCsv("laporan-laba", [channel === "ONLINE" ? "Nomor Pesanan" : "Invoice", channel === "ONLINE" ? "Pelanggan" : "Restoran", "Tanggal", "Laba", "Tonjolan bobot", channel === "ONLINE" ? "Status" : "Sudah dibayar", "Total"], profits.map((item) => [item.invoiceNumber, item.customerName, item.date, invoiceTransactionProfit(item) - invoiceScaleMargin(item), invoiceScaleMargin(item), channel === "ONLINE" ? "Lunas" : item.paidAmount, invoiceTransactionProfit(item)]));
    } else if (visibleTab === "internal") {
      downloadCsv("laporan-biaya-internal", [channel === "ONLINE" ? "Nomor Pesanan" : "Invoice", channel === "ONLINE" ? "Pelanggan" : "Restoran", "Tanggal", "Kategori", "Keterangan", "Nominal"], costLines.map(({ invoice, cost }) => [invoice.invoiceNumber, invoice.customerName, invoice.date, directCostLabel(cost.category), cost.name, cost.amount]));
    } else if (visibleTab === "receivables") {
      downloadCsv("laporan-piutang", ["Nomor", "Restoran", "Tanggal", "Jatuh tempo", "Total", "Dibayar", "Sisa"], unpaid.map((item) => [item.invoiceNumber, item.customerName, item.date, item.dueDate, item.total, item.paidAmount, item.outstandingAmount]));
    } else {
      downloadCsv("laporan-utang-supplier", ["Penerimaan", "Supplier", "Tanggal", "Jatuh tempo", "Total", "Sisa"], bills.map((item) => [item.receiptNumber, supplierName(item), item.date, item.dueDate, item.subtotal, item.paidAmount === undefined ? "" : item.subtotal - item.paidAmount]));
    }
    onNotify("Laporan berhasil diexport");
  };

  const titles: Record<ReportTab, { title: string; description: string }> = {
    sales: { title: channel === "ONLINE" ? "Laporan Pesanan" : "Laporan Penjualan", description: channel === "ONLINE" ? "Analisis pesanan online per periode" : "Analisis penjualan per periode" },
    profit: { title: "Laporan Laba", description: "Omzet dikurangi HPP dan pengeluaran operasional" },
    internal: { title: "Biaya Internal", description: `Rincian biaya langsung per ${channel === "ONLINE" ? "pesanan" : "invoice"}` },
    receivables: { title: channel === "ONLINE" ? "Pesanan Lunas" : "Piutang", description: channel === "ONLINE" ? "Pesanan online dibayar penuh saat dibuat" : "Daftar invoice yang belum lunas" },
    payables: { title: "Hutang Supplier", description: "Tagihan penerimaan stok yang harus diselesaikan ke supplier" },
  };

  return (
    <div className="workspace-page resto-reports">
      <PageHead
        eyebrow={`${channel === "ONLINE" ? "Online" : "Resto"} / Laporan`}
        title={titles[visibleTab].title}
        description={`${titles[visibleTab].description} · ${report.label}`}
      >
        <PeriodSwitcher value={period} onChange={setPeriod} />
        <button className="secondary-outline-button" type="button" onClick={exportCurrent}><Download size={14} /> Export</button>
      </PageHead>
      <Tabs
         value={visibleTab}
        onChange={setTab}
        items={[
          { value: "sales", label: "Penjualan" },
          { value: "profit", label: "Laba" },
          { value: "internal", label: "Biaya Internal" },
           ...(channel === "ONLINE" ? [] : [{ value: "receivables" as const, label: "Piutang" }]),
          { value: "payables", label: "Hutang Supplier" },
        ]}
      />

       {visibleTab === "sales" && (
        <>
          <div className="resource-stats metric-grid metric-grid-4">
            <Metric title="Total Pendapatan" value={money(m.revenue)} />
             <Metric title={channel === "ONLINE" ? "Total Pesanan" : "Total Invoice"} value={`${m.orders} ${channel === "ONLINE" ? "pesanan" : "invoice"}`} />
            <Metric title="Laba Transaksi" value={money(m.transactionProfit)} internal />
            <Metric title="Modal HPP" value={money(m.hpp)} internal detail="produk terjual pada periode ini" />
          </div>
          <SalesChart data={report.daily} label={report.label} />
          <section className="panel">
             <h2 className="panel-title">{channel === "ONLINE" ? "Daftar Pesanan" : "Daftar Invoice Penjualan"}</h2>
            <SortTable
              sort={salesSort.sort}
              onSort={salesSort.toggle}
              count={sales.length}
               empty={`Belum ada ${channel === "ONLINE" ? "pesanan" : "invoice penjualan"} pada periode ini.`}
               columns={[{ key: "number", label: channel === "ONLINE" ? "Nomor Pesanan" : "Nomor" }, { key: "customer", label: channel === "ONLINE" ? "Pelanggan" : "Restoran" }, { key: "date", label: "Tanggal" }, { key: "revenue", label: "Pendapatan", right: true }, { key: "hpp", label: "HPP", right: true }, { key: "direct", label: "Biaya", right: true }, { key: "profit", label: "Laba", right: true }, { key: "margin", label: "Margin", right: true }]}
            >
              {sales.map((item) => {
                const profit = invoiceTransactionProfit(item);
                return (
                  <tr key={item.id}>
                     <Cell label={channel === "ONLINE" ? "Nomor Pesanan" : "Nomor"} className="resource-primary-cell"><button className="text-link" type="button" onClick={() => onNavigate(targetModule, channel === "ONLINE" ? "Pesanan" : "Invoice", false, item.id)}>{item.invoiceNumber}</button></Cell>
                     <Cell label={channel === "ONLINE" ? "Pelanggan" : "Restoran"}>{item.customerName}</Cell>
                    <Cell label="Tanggal" className="nowrap">{item.date}</Cell>
                    <Cell label="Pendapatan" className="num nowrap">{money(item.total)}</Cell>
                    <Cell label="HPP" className="num nowrap">{money(invoiceCostTotal(item))}</Cell>
                    <Cell label="Biaya" className="num nowrap">{money(invoiceDirectCostTotal(item))}</Cell>
                    <Cell label="Laba" className="num nowrap"><span className="text-success">{money(profit)}</span></Cell>
                    <Cell label="Margin" className="num nowrap">{percent(item.total > 0 ? (profit / item.total) * 100 : 0)}</Cell>
                  </tr>
                );
              })}
            </SortTable>
          </section>
        </>
      )}

       {visibleTab === "profit" && (
        <>
          <div className="resource-stats metric-grid metric-grid-5">
            <Metric title="Omzet" value={money(m.revenue)} />
            <Metric title="HPP Produk" value={money(m.hpp)} internal />
            <Metric title="Laba Kotor" value={money(m.grossProfit)} internal />
            <Metric title="Biaya Internal" value={money(m.directCosts)} internal />
            <Metric title="Pengeluaran" value={money(m.operatingExpenses)} internal />
          </div>
          <div className="two-col">
            {[
               { title: channel === "ONLINE" ? "Laba Bersih · Pesanan Lunas" : "Laba Bersih · Sudah Dibayar", note: channel === "ONLINE" ? "Estimasi laba dari seluruh pesanan yang sudah lunas" : "Estimasi laba dari pembayaran yang sudah tercatat", total: m.paidProfit - m.operatingExpenses, scale: m.paidScaleMargin },
               { title: channel === "ONLINE" ? "Laba Bersih · Pesanan Tercatat" : "Laba Bersih · Invoice Terbit", note: channel === "ONLINE" ? "Potensi laba dari seluruh pesanan yang tercatat" : "Potensi laba dari seluruh invoice yang diterbitkan", total: m.netProfit, scale: m.scaleMargin },
            ].map((card) => (
              <section className="panel profit-card" key={card.title}>
                <p className="chart-kicker">{card.title} <em className="internal-tag">Internal</em></p>
                <small>{card.note}</small>
                <div className="profit-card-grid">
                  <div><span>Laba</span><b>{money(card.total - card.scale)}</b></div>
                  <div><span>Tonjolan Bobot</span><b>{money(card.scale)}</b></div>
                  <div><span>Total</span><b className="strong">{money(card.total)}</b></div>
                </div>
              </section>
            ))}
          </div>
          <div className="two-col">
            <ProfitChart data={report.daily} label={report.label} />
            <section className="panel">
              <p className="chart-kicker">Pengeluaran Operasional <em className="internal-tag">Internal</em></p>
              <h2 className="chart-title">{money(m.operatingExpenses)}</h2>
              {report.expenseByCategory.length === 0 ? (
                <div className="empty-state">Belum ada pengeluaran pada periode ini.</div>
              ) : (
                <div className="cost-list">
                  {report.expenseByCategory.map((item) => (
                    <div key={item.category}>
                      <div><span>{item.category}</span><b>{money(item.amount)}</b></div>
                      <div className="cost-bar-track"><i style={{ width: `${m.operatingExpenses > 0 ? (item.amount / m.operatingExpenses) * 100 : 0}%` }} /></div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
          <section className="panel">
            <h2 className="panel-title">Ringkasan Laba</h2>
            <div className="summary-grid">
              <Row label="Omzet" value={money(m.revenue)} />
              <Row label="HPP Produk" value={money(m.hpp)} internal />
              <Row label="Laba Produk" value={money(m.grossProfit)} internal />
              <Row label="Biaya Internal" value={money(m.directCosts)} internal />
              <Row label="Laba Transaksi" value={money(m.transactionProfit)} internal />
               <Row label={channel === "ONLINE" ? "Laba Transaksi · Pesanan Lunas" : "Laba Transaksi · Sudah Dibayar"} value={money(m.paidProfit)} internal />
              <Row label="Pengeluaran Operasional" value={money(m.operatingExpenses)} internal />
              <Row label="Laba Bersih" value={money(m.netProfit)} internal strong />
               <Row label={channel === "ONLINE" ? "Laba Bersih · Pesanan Lunas" : "Laba Bersih · Sudah Dibayar"} value={money(m.paidProfit - m.operatingExpenses)} internal strong />
              <Row label="Margin Bersih" value={percent(m.netMargin)} internal strong />
            </div>
          </section>
          <section className="panel">
             <h2 className="panel-title">Rincian laba per {channel === "ONLINE" ? "pesanan" : "invoice"}</h2>
            <p className="invoice-hint">Laba dipisahkan dari tambahan margin timbangan pada periode ini.</p>
            <SortTable
              sort={profitSort.sort}
              onSort={profitSort.toggle}
              count={profits.length}
               empty={`Belum ada ${channel === "ONLINE" ? "pesanan" : "invoice"} pada periode ini.`}
               columns={[{ key: "number", label: channel === "ONLINE" ? "Nomor Pesanan" : "Invoice" }, { key: "customer", label: channel === "ONLINE" ? "Pelanggan" : "Restoran" }, { key: "date", label: "Tanggal" }, { key: "profit", label: "Laba", right: true }, { key: "scale", label: "Tonjolan Bobot", right: true }, { key: "paid", label: channel === "ONLINE" ? "Status" : "Sudah Dibayar", right: true }, { key: "total", label: "Total", right: true }]}
            >
              {profits.map((item) => {
                const scale = invoiceScaleMargin(item);
                const profit = invoiceTransactionProfit(item);
                return (
                  <tr key={item.id}>
                     <Cell label={channel === "ONLINE" ? "Nomor Pesanan" : "Invoice"} className="resource-primary-cell"><button className="text-link" type="button" onClick={() => onNavigate(targetModule, channel === "ONLINE" ? "Pesanan" : "Invoice", false, item.id)}>{item.invoiceNumber}</button></Cell>
                     <Cell label={channel === "ONLINE" ? "Pelanggan" : "Restoran"}>{item.customerName}</Cell>
                    <Cell label="Tanggal" className="nowrap">{item.date}</Cell>
                    <Cell label="Laba" className="num nowrap"><span className="text-success">{money(profit - scale)}</span></Cell>
                    <Cell label="Tonjolan Bobot" className="num nowrap">{money(scale)}</Cell>
                     <Cell label={channel === "ONLINE" ? "Status" : "Sudah Dibayar"} className="num nowrap">{channel === "ONLINE" ? "Lunas" : money(item.paidAmount)}</Cell>
                    <Cell label="Total" className="num nowrap"><strong>{money(profit)}</strong></Cell>
                  </tr>
                );
              })}
            </SortTable>
          </section>
        </>
      )}

       {visibleTab === "internal" && (
        <>
          <div className="resource-stats metric-grid metric-grid-4">
            <Metric title="Total Biaya Internal" value={money(m.directCosts)} internal />
            <Metric title="Jumlah Biaya" value={`${costLines.length} item`} />
            <Metric title="Kategori Terbesar" value={report.directCostByCategory[0] ? directCostLabel(report.directCostByCategory[0].category) : "—"} internal />
            <Metric title="% dari Pendapatan" value={percent(m.revenue > 0 ? (m.directCosts / m.revenue) * 100 : 0)} internal />
          </div>
          <div className="two-col">
            <section className="panel">
              <p className="chart-kicker">Biaya per kategori <em className="internal-tag">Internal</em></p>
              <h2 className="chart-title">{money(m.directCosts)}</h2>
              {report.directCostByCategory.length === 0 ? (
                <div className="empty-state">Belum ada biaya internal pada periode ini.</div>
              ) : (
                <div className="cost-list">
                  {report.directCostByCategory.map((item) => (
                    <div key={item.category}>
                      <div><span>{directCostLabel(item.category)}</span><b>{money(item.amount)}</b></div>
                      <div className="cost-bar-track"><i style={{ width: `${m.directCosts > 0 ? (item.amount / m.directCosts) * 100 : 0}%` }} /></div>
                    </div>
                  ))}
                </div>
              )}
            </section>
            <section className="panel">
              <p className="chart-kicker">Breakdown kategori</p>
              {report.directCostByCategory.length === 0 ? (
                 <div className="empty-state">Tambahkan biaya internal saat membuat atau mengedit {channel === "ONLINE" ? "pesanan" : "invoice"}.</div>
              ) : (
                <div className="summary-list">
                  {report.directCostByCategory.map((item) => (
                    <Row key={item.category} label={directCostLabel(item.category)} value={`${money(item.amount)} · ${percent(m.directCosts > 0 ? (item.amount / m.directCosts) * 100 : 0)}`} />
                  ))}
                </div>
              )}
            </section>
          </div>
          <section className="panel">
             <h2 className="panel-title">Rincian biaya per {channel === "ONLINE" ? "pesanan" : "invoice"}</h2>
            <SortTable
              sort={internalSort.sort}
              onSort={internalSort.toggle}
              count={costLines.length}
              empty="Belum ada biaya internal pada periode ini."
               columns={[{ key: "number", label: channel === "ONLINE" ? "Nomor Pesanan" : "Invoice" }, { key: "customer", label: channel === "ONLINE" ? "Pelanggan" : "Restoran" }, { key: "date", label: "Tanggal" }, { key: "category", label: "Kategori" }, { key: "name", label: "Keterangan" }, { key: "amount", label: "Nominal", right: true }]}
            >
              {costLines.map(({ invoice, cost }) => (
                <tr key={`${invoice.id}-${cost.id}`}>
                    <Cell label={channel === "ONLINE" ? "Nomor Pesanan" : "Invoice"} className="resource-primary-cell"><button className="text-link" type="button" onClick={() => onNavigate(targetModule, channel === "ONLINE" ? "Pesanan" : "Invoice", false, invoice.id)}>{invoice.invoiceNumber}</button></Cell>
                  <Cell label={channel === "ONLINE" ? "Pelanggan" : "Restoran"}>{invoice.customerName}</Cell>
                  <Cell label="Tanggal" className="nowrap">{invoice.date}</Cell>
                  <Cell label="Kategori" className="nowrap">{directCostLabel(cost.category)}</Cell>
                  <Cell label="Keterangan">{cost.name}</Cell>
                  <Cell label="Nominal" className="num nowrap">{money(cost.amount)}</Cell>
                </tr>
              ))}
            </SortTable>
            <div className="report-foot">
               <span>{costLines.length} biaya pada {report.invoices.filter((item) => (item.directCosts ?? []).length > 0).length} {channel === "ONLINE" ? "pesanan" : "invoice"}</span>
              <b>Total: {money(m.directCosts)}</b>
            </div>
          </section>
        </>
      )}

       {visibleTab === "receivables" && (
        <>
          <div className="resource-stats">
            <Metric title="Total Piutang" value={money(m.receivables)} detail="Sisa saat ini untuk invoice pada periode ini" icon={<AlertTriangle size={16} />} tone={m.receivables > 0 ? "warn" : undefined} />
            <Metric title="Invoice Overdue" value={`${m.overdueCount} invoice`} tone={m.overdueCount > 0 ? "danger" : undefined} />
            <Metric title="Nilai Overdue" value={money(m.overdueAmount)} tone={m.overdueAmount > 0 ? "danger" : undefined} />
          </div>
          <section className="panel">
            <SortTable
              sort={receivableSort.sort}
              onSort={receivableSort.toggle}
              count={unpaid.length}
              empty="Tidak ada piutang outstanding. Semua invoice telah lunas!"
              columns={[{ key: "number", label: "Nomor Invoice" }, { key: "customer", label: "Restoran" }, { key: "date", label: "Tanggal" }, { key: "due", label: "Jatuh Tempo" }, { key: "total", label: "Total", right: true }, { key: "paid", label: "Dibayar", right: true }, { key: "remaining", label: "Sisa", right: true }, { key: "status", label: "Status" }]}
            >
              {unpaid.map((item) => {
                const status = effectiveInvoiceStatus(item, asOf);
                return (
                  <tr key={item.id}>
                    <Cell label="Nomor Invoice" className="resource-primary-cell"><button className="text-link" type="button" onClick={() => onNavigate(targetModule, "Invoice", false, item.id)}>{item.invoiceNumber}</button></Cell>
                    <Cell label="Restoran">{item.customerName}</Cell>
                    <Cell label="Tanggal" className="nowrap">{item.date}</Cell>
                    <Cell label="Jatuh Tempo" className="nowrap"><span className={status === "OVERDUE" ? "text-danger" : undefined}>{item.dueDate || "—"}</span></Cell>
                    <Cell label="Total" className="num nowrap">{money(item.total)}</Cell>
                    <Cell label="Dibayar" className="num nowrap">{item.paidAmount > 0 ? <span className="text-success">{money(item.paidAmount)}</span> : "—"}</Cell>
                    <Cell label="Sisa" className="num nowrap"><strong className={status === "OVERDUE" ? "text-danger" : undefined}>{money(item.outstandingAmount)}</strong></Cell>
                    <Cell label="Status" className="nowrap"><span className={`status status-${status === "OVERDUE" ? "danger" : status === "PARTIALLY_PAID" ? "tercatat" : "berjalan"}`}>{status === "OVERDUE" ? "Jatuh tempo" : invoiceStatusLabel(status)}</span></Cell>
                  </tr>
                );
              })}
            </SortTable>
            <div className="report-foot">
              <span>{unpaid.length} invoice belum lunas</span>
              <b>Total: {money(m.receivables)}</b>
            </div>
          </section>
        </>
      )}

       {visibleTab === "payables" && (
        <>
          <div className="resource-stats">
            <Metric title="Total Hutang" value={money(payables.total)} detail="Sisa saat ini untuk penerimaan pada periode ini" icon={<Wallet size={16} />} tone={payables.total > 0 ? "danger" : undefined} />
            <Metric title="Tagihan Jatuh Tempo" value={`${payables.overdueCount} tagihan`} tone={payables.overdueCount > 0 ? "warn" : undefined} />
            <Metric title="Nilai Jatuh Tempo" value={money(payables.overdueAmount)} tone={payables.overdueAmount > 0 ? "danger" : undefined} />
          </div>
          {payables.unverifiedCount > 0 && (
            <p className="invoice-hint">{payables.unverifiedCount} penerimaan lama belum diketahui status pembayarannya dan tidak dihitung sebagai hutang. Verifikasi di halaman Utang.</p>
          )}
          <section className="panel">
            <div className="resto-toolbar resource-toolbar">
              <h2 className="panel-title">Tagihan supplier</h2>
              <button className="secondary-outline-button compact" type="button" onClick={() => onNavigate(targetModule, "Utang")}>Kelola di halaman Utang</button>
            </div>
            <SortTable
              sort={payableSort.sort}
              onSort={payableSort.toggle}
              count={bills.length}
              empty="Belum ada hutang supplier pada periode ini."
              columns={[{ key: "number", label: "Tagihan" }, { key: "supplier", label: "Supplier" }, { key: "due", label: "Jatuh Tempo" }, { key: "total", label: "Total", right: true }, { key: "remaining", label: "Sisa", right: true }, { key: "status", label: "Status" }]}
            >
              {bills.map((item) => {
                const status = supplierBillStatus(item, asOf);
                const remaining = item.paidAmount === undefined ? null : Math.max(0, item.subtotal - item.paidAmount);
                return (
                  <tr key={item.id}>
                    <Cell label="Tagihan" className="resource-primary-cell"><strong>{item.receiptNumber}</strong>{item.supplierReference && <small className="cell-sub">Ref: {item.supplierReference}</small>}</Cell>
                    <Cell label="Supplier">{supplierName(item)}<small className="cell-sub">{item.date}</small></Cell>
                    <Cell label="Jatuh Tempo" className="nowrap"><span className={status === "OVERDUE" ? "text-danger" : undefined}>{item.dueDate || "—"}</span></Cell>
                    <Cell label="Total" className="num nowrap">{money(item.subtotal)}</Cell>
                    <Cell label="Sisa" className="num nowrap">{remaining === null ? "Belum diketahui" : <strong className={remaining > 0 ? "text-danger" : undefined}>{money(remaining)}</strong>}</Cell>
                    <Cell label="Status" className="nowrap"><span className={`status status-${billTone[status].tone}`}>{billTone[status].label}</span></Cell>
                  </tr>
                );
              })}
            </SortTable>
          </section>
        </>
      )}
    </div>
  );
}
