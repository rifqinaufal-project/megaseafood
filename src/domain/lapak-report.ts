import type { BusinessState } from "@/src/domain/business-state";
import { inRange, monthKey, type DateRange } from "@/src/domain/lapak-periods";
import { lapakPeriodTotals } from "@/src/domain/lapak-totals";

type State = Pick<BusinessState, "commissions" | "lapakSales" | "sourcings" | "lapakExpenses">;

export type LapakTotals = {
  commission: number;
  sales: number;
  revenue: number;
  expense: number;
  profit: number;
};

export type LapakMonthRow = LapakTotals & { key: string };

// Rincian Lapak per bulan, terbaru dulu. Data difilter rentang sekali, lalu dikelompokkan per bulan.
// Setiap bulan memakai lapakPeriodTotals, jadi aturan hitungnya sama dengan dashboard. Pengadaan tidak masuk profit (PLAN).
export function lapakMonthlyReport(state: State, range: DateRange | null): LapakMonthRow[] {
  const inPeriod = <T extends { date: string }>(items: readonly T[]) => items.filter((item) => inRange(item.date, range));
  const commissions = inPeriod(state.commissions);
  const sales = inPeriod(state.lapakSales);
  const sourcings = inPeriod(state.sourcings);
  const expenses = inPeriod(state.lapakExpenses);

  const keys = new Set([...commissions, ...sales, ...sourcings, ...expenses].map((item) => monthKey(item.date)).filter(Boolean));
  return [...keys]
    .sort((a, b) => b.localeCompare(a))
    .map((key) => {
      const inMonth = <T extends { date: string }>(items: readonly T[]) => items.filter((item) => monthKey(item.date) === key);
      const totals = lapakPeriodTotals({
        commissions: inMonth(commissions),
        sales: inMonth(sales),
        sourcings: inMonth(sourcings),
        expenses: inMonth(expenses),
      });
      const revenue = totals.commissionTotal + totals.salesTotal;
      return {
        key,
        commission: totals.commissionTotal,
        sales: totals.salesTotal,
        revenue,
        expense: totals.expenseTotal,
        profit: revenue - totals.expenseTotal,
      };
    });
}

// Total seluruh baris bulanan. Dijumlahkan dari baris agar konsisten dengan tabel.
export function lapakReportTotals(rows: readonly LapakTotals[]): LapakTotals {
  return rows.reduce<LapakTotals>(
    (sum, row) => ({
      commission: sum.commission + row.commission,
      sales: sum.sales + row.sales,
      revenue: sum.revenue + row.revenue,
      expense: sum.expense + row.expense,
      profit: sum.profit + row.profit,
    }),
    { commission: 0, sales: 0, revenue: 0, expense: 0, profit: 0 },
  );
}
