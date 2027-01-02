import type { BusinessState, DevidenExpense, SalesChannel } from "./business-state";
import { invoiceTransactionProfit } from "./invoice";
import { inRange, periodRange, shiftDays, weekBounds, monthBounds, monthShortLabel, type LapakPeriod } from "./lapak-periods";

export type DevidenSummary = {
  lapak: number;
  resto: number;
  online: number;
  total: number;
};

export type DevidenMonthSummary = {
  month: string;
  channels: DevidenSummary;
  income: number;
  expenses: DevidenExpense[];
  expenseTotal: number;
  total: number;
};

export type DevidenYearSummary = {
  year: number;
  months: DevidenMonthSummary[];
  income: number;
  expenseTotal: number;
  total: number;
};

export type DevidenTrendPoint = {
  key: string;
  label: string;
  lapak: number;
  resto: number;
  online: number;
};

/** Calculate each channel's net profit over one shared period for Deviden. */
export function buildDevidenSummary(
  business: BusinessState,
  period: LapakPeriod,
  anchor: string,
): DevidenSummary {
  const range = periodRange(period, anchor);
  const inPeriod = (date: string) => inRange(date, range);
  const sum = <T,>(items: T[], amount: (item: T) => number) =>
    items.reduce((total, item) => total + amount(item), 0);
  const lapak =
    sum(business.commissions.filter((item) => inPeriod(item.date)), (item) => item.amount) -
    sum(business.lapakExpenses.filter((item) => inPeriod(item.date)), (item) => item.amount);
  const profitForChannel = (channel: SalesChannel) =>
    sum(
      business.invoices.filter((item) => item.salesChannel === channel && inPeriod(item.date)),
      invoiceTransactionProfit,
    ) -
    sum(
      // Historical operating expenses without a channel belong to Resto.
      business.operatingExpenses.filter(
        (item) => (item.salesChannel ?? "RESTAURANT") === channel && inPeriod(item.date),
      ),
      (item) => item.amount,
    );
  const resto = profitForChannel("RESTAURANT");
  const online = profitForChannel("ONLINE");

  return { lapak, resto, online, total: lapak + resto + online };
}

/** Build aligned daily or monthly channel-profit points for the Deviden trend chart. */
export function buildDevidenTrend(
  business: BusinessState,
  period: LapakPeriod,
  anchor: string,
  asOfDate: string,
): DevidenTrendPoint[] {
  const day = (date: string): DevidenTrendPoint => {
    const value = buildDevidenSummary(business, "Harian", date);
    return { key: date, label: date.slice(8, 10), ...value };
  };

  if (period === "Harian") {
    return [{ key: anchor, label: anchor.slice(8, 10), ...buildDevidenSummary(business, "Harian", anchor) }];
  }
  if (period === "Mingguan" || period === "Bulanan") {
    const range = period === "Mingguan" ? weekBounds(anchor) : monthBounds(anchor);
    const days: DevidenTrendPoint[] = [];
    for (let date = range.from; date <= range.to; date = shiftDays(date, 1)) days.push(day(date));
    return days;
  }

  const dates = [
    ...business.commissions.map((item) => item.date),
    ...business.lapakExpenses.map((item) => item.date),
    ...business.invoices.map((item) => item.date),
    ...business.operatingExpenses.map((item) => item.date),
    asOfDate,
  ].filter(Boolean).sort();
  const first = dates[0] ?? asOfDate;
  const last = dates.at(-1) ?? asOfDate;
  const points: DevidenTrendPoint[] = [];
  let year = Number(first.slice(0, 4));
  let month = Number(first.slice(5, 7));
  const lastKey = last.slice(0, 7);
  while (`${year}-${String(month).padStart(2, "0")}` <= lastKey) {
    const monthKey = `${year}-${String(month).padStart(2, "0")}`;
    points.push({
      key: monthKey,
      label: monthShortLabel(monthKey),
      ...buildDevidenSummary(business, "Bulanan", `${monthKey}-01`),
    });
    month += 1;
    if (month > 12) { month = 1; year += 1; }
  }
  return points;
}

/** Build the 12 calendar rows in the Deviden ledger without changing channel profit. */
export function buildDevidenYearSummary(
  business: BusinessState,
  year: number,
): DevidenYearSummary {
  const months = Array.from({ length: 12 }, (_, index) => {
    const month = `${year}-${String(index + 1).padStart(2, "0")}`;
    const channels = buildDevidenSummary(business, "Bulanan", `${month}-01`);
    const expenses = business.devidenExpenses
      .filter((expense) => expense.date.startsWith(`${month}-`))
      .sort((left, right) => left.date.localeCompare(right.date) || left.id.localeCompare(right.id));
    const expenseTotal = sumAmounts(expenses);
    const income = channels.total;
    return { month, channels, income, expenses, expenseTotal, total: income - expenseTotal };
  });
  const income = months.reduce((total, month) => total + month.income, 0);
  const expenseTotal = months.reduce((total, month) => total + month.expenseTotal, 0);
  return { year, months, income, expenseTotal, total: income - expenseTotal };
}

/** Sum stored expense amounts for one already-filtered month. */
const sumAmounts = (items: Array<{ amount: number }>) =>
  items.reduce((total, item) => total + item.amount, 0);
