import type { BusinessState } from "@/src/domain/business-state";
import { shiftDays, type DateRange } from "@/src/domain/lapak-periods";

type Batch = BusinessState["batches"][number];

export type DailyLapakTotal = {
  date: string;
  income: number;
  cost: number;
  profit: number;
};

export type BatchProfit = {
  batch: Batch;
  revenue: number;
  cost: number;
  profit: number;
};

/** Current Buku Tagihan balance: credits billed minus debits received. */
export function lapakLedgerBalance(rows: BusinessState["lapakSales"]): number {
  return rows.reduce((balance, row) => balance + (row.kind === "KREDIT" ? row.amount : -row.amount), 0);
}

/**
 * Pendapatan dan biaya per hari, terbaru dulu. Tanpa range, tampilkan `days` hari terakhir;
 * null berarti seluruh tanggal transaksi, sedangkan range membatasi tanggal inklusif.
 * Pendapatan Lapak berasal dari komisi; Buku Tagihan adalah piutang dan tidak masuk profit.
 */
export function dailyLapakTotals(
  business: Pick<BusinessState, "commissions" | "lapakExpenses">,
  anchor: string,
  days = 7,
  range?: DateRange | null,
): DailyLapakTotal[] {
  const dates = range === undefined
    ? Array.from({ length: days }, (_, index) => shiftDays(anchor, -index))
    : range === null
      ? [...new Set([
          ...business.commissions.map((item) => item.date),
          ...business.lapakExpenses.map((item) => item.date),
        ].filter(Boolean))].sort((a, b) => b.localeCompare(a))
      : (() => {
          const result: string[] = [];
          for (let date = range.from; date && date <= range.to; date = shiftDays(date, 1)) {
            result.push(date);
          }
          return result.reverse();
        })();

  return dates.map((date) => {
    const income = business.commissions
      .filter((item) => item.date === date)
      .reduce((sum, item) => sum + item.amount, 0);
    const cost = business.lapakExpenses
      .filter((item) => item.date === date)
      .reduce((sum, item) => sum + item.amount, 0);
    return { date, income, cost, profit: income - cost };
  });
}

/**
 * Batch dengan profit tertinggi: komisi batch dikurangi pengeluaran batch.
 * Batch tanpa komisi maupun pengeluaran pada data yang diberikan tidak ikut.
 */
export function topProfitBatches(
  batches: readonly Batch[],
  commissions: BusinessState["commissions"],
  expenses: BusinessState["lapakExpenses"],
  limit = 3,
): BatchProfit[] {
  return batches
    .map((batch) => {
      const revenue = commissions
        .filter((item) => item.batchId === batch.id)
        .reduce((sum, item) => sum + item.amount, 0);
      const cost = expenses
        .filter((item) => item.batchId === batch.id)
        .reduce((sum, item) => sum + item.amount, 0);
      return { batch, revenue, cost, profit: revenue - cost };
    })
    .filter((item) => item.revenue > 0 || item.cost > 0)
    .sort((a, b) => b.profit - a.profit)
    .slice(0, limit);
}
