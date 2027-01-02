"use client";

import { Globe, Pencil, Plus, Store, TrendingUp, Trash2, Utensils, Wallet } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { BusinessCommands } from "@/src/application/use-cases/business-commands";
import { Button } from "@/src/components/ui/button";
import { Dialog, DialogClose, DialogTrigger } from "@/src/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/src/components/ui/table";
import {
  DEVIDEN_EXPENSE_KINDS,
  formatRupiah,
  type BusinessState,
  type DevidenExpense,
  type DevidenExpenseKind,
} from "@/src/domain/business-state";
import {
  buildDevidenSummary,
  buildDevidenTrend,
} from "@/src/domain/deviden";
import {
  LAPAK_PERIODS,
  inRange,
  periodLabel,
  periodRange,
  type LapakPeriod,
} from "@/src/domain/lapak-periods";
import {
  FormField,
  MoneyInput,
  parseMoney,
  report,
  RestoPrimaryButton,
  type Notify,
} from "./resto-ui";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { DashboardMonthPicker } from "./components/DashboardMonthPicker";
import LapakFormDialog from "./components/LapakFormDialog";
import type { NavigateTarget } from "./shell/dashboard-navigation-context";

type ExpenseDraft = {
  id?: string;
  date: string;
  kind: DevidenExpenseKind;
  recipient: string;
  description: string;
  amount: string;
};

/** Format a signed amount using the project's rupiah convention. */
const money = (amount: number) =>
  `${amount < 0 ? "-" : ""}Rp ${formatRupiah(Math.abs(amount))}`;

/** Stable label for expense actions and confirmation copy. */
const expenseLabel = (expense: DevidenExpense) =>
  expense.description || expense.recipient?.trim() || expense.kind || "Lainnya";

const CHANNELS = [
  { key: "lapak", label: "Lapak", color: "#6ea8fe" },
  { key: "resto", label: "Resto", color: "#4db88d" },
  { key: "online", label: "Online", color: "#e0a63a" },
] as const;

/** Round a positive amount up to a readable chart scale. */
const niceCeil = (value: number) => {
  if (value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const normalized = value / magnitude;
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return step * magnitude;
};

/** Short rupiah label for chart axes. */
const compactMoney = (value: number) => {
  const amount = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  const format = (scaled: number) => {
    const rounded = Math.round(scaled * 10) / 10;
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace(".", ",");
  };
  if (amount >= 1_000_000_000) return `${sign}Rp ${format(amount / 1_000_000_000)} M`;
  if (amount >= 1_000_000) return `${sign}Rp ${format(amount / 1_000_000)} jt`;
  if (amount >= 1_000) return `${sign}Rp ${format(amount / 1_000)} rb`;
  return `${sign}Rp ${formatRupiah(amount)}`;
};

/** Show one shared scale with a separate line for each sales channel. */
function DevidenProfitChart({
  points,
}: {
  points: ReturnType<typeof buildDevidenTrend>;
}) {
  const width = 720;
  const height = 260;
  const padLeft = 70;
  const padRight = 16;
  const padTop = 16;
  const padBottom = 36;
  const values = points.flatMap((point) => [point.lapak, point.resto, point.online]);
  const high = niceCeil(Math.max(0, ...values));
  const lowest = Math.min(0, ...values);
  const low = lowest < 0 ? -niceCeil(-lowest) : 0;
  const span = high - low || 1;
  const x = (index: number) =>
    points.length === 1
      ? padLeft + (width - padLeft - padRight) / 2
      : padLeft + (index / (points.length - 1)) * (width - padLeft - padRight);
  const y = (value: number) =>
    height - padBottom - ((value - low) / span) * (height - padTop - padBottom);
  const yTicks = Array.from({ length: 5 }, (_, index) => low + (span * index) / 4);
  const step = Math.max(1, Math.ceil(points.length / 6));
  const xTickIndexes = points.length <= 7
    ? points.map((_, index) => index)
    : [...Array.from({ length: Math.ceil(points.length / step) }, (_, index) => index * step), points.length - 1]
        .filter((index, position, list) => index < points.length && list.indexOf(index) === position);
  const axisLabel = (point: ReturnType<typeof buildDevidenTrend>[number]) =>
    point.key.length === 10 ? `${point.key.slice(8, 10)}/${point.key.slice(5, 7)}` : point.label;
  const [active, setActive] = useState<{ channelIndex: number; pointIndex: number } | null>(null);
  const activeChannel = active ? CHANNELS[active.channelIndex] : null;
  const activePoint = active ? points[active.pointIndex] : null;
  const activeValue = activeChannel && activePoint ? activePoint[activeChannel.key] : 0;

  return (
    <section className="lapak-tile lapak-minimal-daily-card min-w-0" aria-label="Grafik profit bersih gabungan">
      <header className="lapak-minimal-section-heading">
        <div>
          <span className="lapak-section-kicker">Tren</span>
          <h2>Profit bersih gabungan</h2>
        </div>
        <span className="text-xs text-muted-foreground">Rupiah</span>
      </header>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Legenda grafik">
        {CHANNELS.map((channel) => (
          <span key={channel.key} className="inline-flex items-center gap-1.5">
            <i className="inline-block size-2 rounded-full" style={{ backgroundColor: channel.color }} aria-hidden="true" />
            {channel.label}
          </span>
        ))}
      </div>
      <div className="relative mt-2">
      <svg
        className="h-auto w-full overflow-visible"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Grafik tiga garis profit bersih Lapak, Resto, dan Online"
      >
        {yTicks.map((tick) => (
          <g key={tick}>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={y(tick)}
              y2={y(tick)}
              stroke="var(--dashboard-border, currentColor)"
              strokeDasharray={tick === 0 ? "4 4" : "2 4"}
              opacity={tick === 0 ? 0.8 : 0.45}
            />
            <text
              x={padLeft - 8}
              y={y(tick) + 4}
              textAnchor="end"
              className="fill-muted-foreground text-[10px] tabular-nums"
            >
              {compactMoney(tick)}
            </text>
          </g>
        ))}
        <line
          x1={padLeft}
          x2={padLeft}
          y1={padTop}
          y2={height - padBottom}
          stroke="var(--dashboard-border, currentColor)"
          opacity="0.8"
        />
        <line
          x1={padLeft}
          x2={width - padRight}
          y1={height - padBottom}
          y2={height - padBottom}
          stroke="var(--dashboard-border, currentColor)"
          opacity="0.8"
        />
        {xTickIndexes.map((index) => (
          <g key={points[index].key}>
            <line
              x1={x(index)}
              x2={x(index)}
              y1={height - padBottom}
              y2={height - padBottom + 4}
              stroke="var(--dashboard-border, currentColor)"
              opacity="0.8"
            />
            <text
              x={x(index)}
              y={height - padBottom + 18}
              textAnchor="middle"
              className="fill-muted-foreground text-[10px] tabular-nums"
            >
              {axisLabel(points[index])}
            </text>
          </g>
        ))}
        {CHANNELS.map((channel, channelIndex) => {
          const line = points.map((point, index) => `${x(index)},${y(point[channel.key])}`).join(" ");
          return (
            <g key={channel.key}>
              {points.length > 1 && (
                <polyline points={line} fill="none" stroke={channel.color} strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
              )}
              {points.map((point, index) => (
                <g key={point.key}>
                  <circle
                    cx={x(index)}
                    cy={y(point[channel.key])}
                    r="10"
                    fill="transparent"
                    tabIndex={0}
                    role="img"
                    aria-label={`${channel.label} ${point.label}: ${money(point[channel.key])}`}
                    className="cursor-pointer outline-none"
                    onMouseEnter={() => setActive({ channelIndex, pointIndex: index })}
                    onMouseLeave={() => setActive(null)}
                    onFocus={() => setActive({ channelIndex, pointIndex: index })}
                    onBlur={() => setActive(null)}
                  />
                  <circle cx={x(index)} cy={y(point[channel.key])} r="3.5" fill={channel.color} pointerEvents="none" />
                </g>
              ))}
            </g>
          );
        })}
      </svg>
      {activeChannel && activePoint && (
        <div
          className="pointer-events-none absolute z-10 min-w-max rounded-lg border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-lg"
          style={{
            left: `${Math.min(88, Math.max(12, (x(active!.pointIndex) / width) * 100))}%`,
            top: `${(y(activeValue) / height) * 100}%`,
            transform: "translate(-50%, calc(-100% - 10px))",
          }}
        >
          <span className="flex items-center gap-1.5 font-medium">
            <i className="inline-block size-2 rounded-full" style={{ backgroundColor: activeChannel.color }} aria-hidden="true" />
            {activeChannel.label} · {axisLabel(activePoint)}
          </span>
          <span className="mt-0.5 block tabular-nums text-muted-foreground">{money(activeValue)}</span>
        </div>
      )}
      </div>
    </section>
  );
}

/** Show shared-period KPIs, a combined channel chart, and the Deviden ledger. */
export function DevidenDashboard({
  business,
  commands,
  onNotify,
  asOfDate,
}: {
  business: BusinessState;
  commands: BusinessCommands;
  onNavigate: NavigateTarget;
  onNotify: Notify;
  /** Server-computed WIB date, stable across the initial client hydration. */
  asOfDate: string;
}) {
  const currentMonth = asOfDate.slice(0, 7);
  const [expenseForm, setExpenseForm] = useState<ExpenseDraft | null>(null);
  const [expenseToDelete, setExpenseToDelete] = useState<DevidenExpense | null>(null);
  const [period, setPeriod] = useState<LapakPeriod>("Bulanan");
  const [periodMonth, setPeriodMonth] = useState(currentMonth);
  const anchor = period === "Bulanan" ? `${periodMonth}-01` : asOfDate;
  const range = periodRange(period, anchor);
  const summary = buildDevidenSummary(business, period, anchor);
  const trend = buildDevidenTrend(business, period, anchor, asOfDate);
  const expenses = business.devidenExpenses
    .filter((expense) => inRange(expense.date, range))
    .sort((left, right) => right.date.localeCompare(left.date) || right.id.localeCompare(left.id));
  const expenseTotal = expenses.reduce((total, expense) => total + expense.amount, 0);
  const remaining = summary.total - expenseTotal;

  const stats = [
    { label: "Total profit bersih", value: summary.total, detail: "Gabungan semua channel", icon: TrendingUp },
    { label: "Deviden", value: remaining, detail: "Setelah pengeluaran bersama", icon: Wallet },
    { label: "Lapak", value: summary.lapak, detail: "Komisi dikurangi biaya", icon: Store },
    { label: "Resto", value: summary.resto, detail: "Setelah HPP dan biaya", icon: Utensils },
    { label: "Online", value: summary.online, detail: "Setelah HPP dan biaya", icon: Globe },
  ];

  const defaultExpenseDate = () =>
    period === "Bulanan" && periodMonth !== currentMonth ? `${periodMonth}-01` : asOfDate;

  const startExpense = (expense?: DevidenExpense) => {
    setExpenseForm(
      expense
        ? {
            id: expense.id,
            date: expense.date,
            kind: expense.kind ?? "Lainnya",
            recipient: expense.recipient ?? "",
            description: expense.description,
            amount: String(expense.amount),
          }
        : {
            date: defaultExpenseDate(),
            kind: "Gaji",
            recipient: "",
            description: "",
            amount: "",
          },
    );
  };

  const submitExpense = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!expenseForm) return;
    const input = {
      date: expenseForm.date,
      kind: expenseForm.kind,
      recipient: expenseForm.recipient,
      description: expenseForm.description,
      amount: parseMoney(expenseForm.amount),
    };
    const result = expenseForm.id
      ? commands.updateDevidenExpense(expenseForm.id, input)
      : commands.addDevidenExpense(input);
    if (report(onNotify, result)) setExpenseForm(null);
  };

  return (
    <div className="lapak-overview lapak-dashboard-overview lapak-minimal-dashboard deviden-dashboard">
      <header className="lapak-minimal-header">
        <div className="lapak-overview-intro">
          <span className="lapak-eyebrow">{periodLabel(period, anchor)}</span>
          <h1>Deviden</h1>
        </div>
        <div className="lapak-minimal-header-actions">
          <div className="lapak-period-control">
            <div className="lapak-overview-periods" role="group" aria-label="Periode Deviden">
              {LAPAK_PERIODS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={option === period}
                  onClick={() => {
                    setPeriod(option);
                    setExpenseForm(null);
                  }}
                >
                  {option}
                </button>
              ))}
            </div>
            {period === "Bulanan" && <DashboardMonthPicker value={periodMonth} onChange={setPeriodMonth} />}
          </div>
        </div>
      </header>

      <section className="lapak-minimal-kpis lapak-bento-metrics deviden-kpis" aria-label="Ringkasan profit bersih">
        {stats.map(({ label, value, detail, icon: Icon }) => (
          <article className="lapak-tile lapak-kpi" key={label}>
            <div className="lapak-kpi-head">
              <span className="lapak-tile-icon">
                <Icon size={17} aria-hidden="true" />
              </span>
              <span className="lapak-kpi-label">{label}</span>
            </div>
            <strong className={`lapak-kpi-value ${value < 0 ? "lapak-loss" : value > 0 ? "lapak-gain" : ""}`}>
              {money(value)}
            </strong>
            <div className="lapak-kpi-footer">
              <span className="lapak-kpi-detail">{detail}</span>
            </div>
          </article>
        ))}
      </section>

      <DevidenProfitChart points={trend} />

      <Dialog open={expenseForm !== null} onOpenChange={(open) => { if (!open) setExpenseForm(null); }}>
        <section className="lapak-tile lapak-minimal-daily-card min-w-0" aria-label="Rincian Deviden">
          <header className="lapak-minimal-section-heading flex-wrap">
            <div>
              <span className="lapak-section-kicker">Rincian</span>
              <h2>Deviden</h2>
              <p>{periodLabel(period, anchor)}</p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => startExpense()}>
              <Plus aria-hidden="true" /> Tambah pengeluaran
            </Button>
          </header>
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            <div className="rounded-lg border border-border p-3">
              <span className="text-xs text-muted-foreground">Pemasukan</span>
              <strong className="mt-1 block tabular-nums">{money(summary.total)}</strong>
            </div>
            <div className="rounded-lg border border-border p-3">
              <span className="text-xs text-muted-foreground">Total pengeluaran</span>
              <strong className="mt-1 block tabular-nums">{money(expenseTotal)}</strong>
            </div>
            <div className="rounded-lg border border-border p-3">
              <span className="text-xs text-muted-foreground">Sisa Deviden</span>
              <strong className={`mt-1 block tabular-nums ${remaining < 0 ? "lapak-loss" : remaining > 0 ? "lapak-gain" : ""}`}>
                {money(remaining)}
              </strong>
            </div>
          </div>
          <div className="mt-4 rounded-xl border focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring" role="region" aria-label="Tabel Deviden" tabIndex={0}>
            <Table className="[&_td]:px-3 [&_td]:py-2.5 [&_th]:px-3">
              <TableCaption className="sr-only">Pengeluaran bersama Deviden</TableCaption>
              <TableHeader className="bg-muted/40 text-xs text-muted-foreground">
                <TableRow>
                  <TableHead scope="col">Tanggal</TableHead>
                  <TableHead scope="col">Jenis</TableHead>
                  <TableHead scope="col" className="w-full">Penerima</TableHead>
                  <TableHead scope="col" className="text-right">Nominal</TableHead>
                  <TableHead scope="col" className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expenses.length ? expenses.map((expense) => {
                  const recipient = expense.recipient?.trim() ?? "";
                  const label = expenseLabel(expense);
                  return (
                    <TableRow key={expense.id} className="align-top hover:bg-muted-foreground/10">
                      <TableCell className="tabular-nums">{expense.date}</TableCell>
                      <TableCell>{expense.kind ?? "Lainnya"}</TableCell>
                      <TableCell className="min-w-40 whitespace-normal">
                        <span className="font-medium wrap-anywhere">{recipient || "—"}</span>
                        {expense.description && (
                          <span className="block text-xs text-muted-foreground wrap-anywhere">{expense.description}</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{money(expense.amount)}</TableCell>
                      <TableCell className="text-right">
                        <span className="inline-flex items-center gap-0.5">
                          <DialogTrigger
                            render={<Button variant="ghost" size="icon-xs" />}
                            aria-label={`Edit pengeluaran ${label}`}
                            title={`Edit pengeluaran ${label}`}
                            onClick={() => startExpense(expense)}
                          >
                            <Pencil aria-hidden="true" />
                          </DialogTrigger>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            aria-label={`Hapus pengeluaran ${label}`}
                            title={`Hapus pengeluaran ${label}`}
                            onClick={() => setExpenseToDelete(expense)}
                          >
                            <Trash2 aria-hidden="true" />
                          </Button>
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                }) : (
                  <TableRow>
                    <TableCell colSpan={5} className="py-6 text-center whitespace-normal text-muted-foreground">Belum ada pengeluaran bersama pada periode ini.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </section>

        {expenseForm && (
          <LapakFormDialog
            title={expenseForm.id ? "Edit pengeluaran bersama" : "Tambah pengeluaran bersama"}
            description={periodLabel(period, anchor)}
          >
            <form className="grid gap-3" onSubmit={submitExpense}>
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField label="Tanggal *">
                  <input
                    required
                    type="date"
                    value={expenseForm.date}
                    onChange={(event) => setExpenseForm({ ...expenseForm, date: event.currentTarget.value })}
                  />
                </FormField>
                <FormField label="Jenis *">
                  <select
                    required
                    value={expenseForm.kind}
                    onChange={(event) => setExpenseForm({ ...expenseForm, kind: event.currentTarget.value as DevidenExpenseKind })}
                  >
                    {DEVIDEN_EXPENSE_KINDS.map((kind) => <option key={kind} value={kind}>{kind}</option>)}
                  </select>
                </FormField>
              </div>
              <FormField label="Penerima *">
                <input
                  required
                  value={expenseForm.recipient}
                  placeholder="Contoh: Arif"
                  onChange={(event) => setExpenseForm({ ...expenseForm, recipient: event.currentTarget.value })}
                />
              </FormField>
              <FormField label="Jumlah (Rp) *">
                <MoneyInput required value={expenseForm.amount} onChange={(amount) => setExpenseForm({ ...expenseForm, amount })} />
              </FormField>
              <FormField label="Keterangan">
                <input
                  value={expenseForm.description}
                  placeholder="Contoh: THR Lebaran"
                  onChange={(event) => setExpenseForm({ ...expenseForm, description: event.currentTarget.value })}
                />
              </FormField>
              <div className="flex flex-wrap justify-end gap-2">
                <DialogClose render={<Button type="button" variant="outline" />}>Batal</DialogClose>
                <RestoPrimaryButton type="submit">{expenseForm.id ? "Simpan perubahan" : "Simpan pengeluaran"}</RestoPrimaryButton>
              </div>
            </form>
          </LapakFormDialog>
        )}
      </Dialog>

      <ConfirmDialog
        open={expenseToDelete !== null}
        onOpenChange={(open) => { if (!open) setExpenseToDelete(null); }}
        title="Hapus pengeluaran?"
        description={expenseToDelete ? `Pengeluaran "${expenseLabel(expenseToDelete)}" akan dihapus dan tidak bisa dibatalkan.` : ""}
        onConfirm={() => {
          if (!expenseToDelete) return;
          report(onNotify, commands.deleteDevidenExpense(expenseToDelete.id));
          setExpenseToDelete(null);
        }}
      />
    </div>
  );
}
