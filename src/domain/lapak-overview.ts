import type { BusinessState } from "@/src/domain/business-state";
import { inRange, type DateRange } from "@/src/domain/lapak-periods";
import { sourcingTotals } from "@/src/domain/sourcing";
import { batchesInPeriod, batchListTotals, commissionTotalForBatch, expenseTotalForBatch, lapakPeriodTotals } from "@/src/domain/lapak-totals";

type State = Pick<BusinessState, "batches" | "commissions" | "lapakSales" | "sourcings" | "lapakExpenses">;

// Ringkasan dashboard Lapak untuk satu periode. Pendapatan dan biaya memakai aturan lapakPeriodTotals.
// Pengadaan tidak masuk profit (PLAN); sisanya hanya dilaporkan sebagai sisa bayar.
export function lapakOverview(state: State, range: DateRange | null) {
  const inPeriod = <T extends { date: string }>(items: readonly T[]) => items.filter((item) => inRange(item.date, range));
  const commissions = inPeriod(state.commissions);
  const sales = inPeriod(state.lapakSales);
  const sourcings = inPeriod(state.sourcings);
  const expenses = inPeriod(state.lapakExpenses);

  const totals = lapakPeriodTotals({ commissions, sales, sourcings, expenses });
  const revenue = totals.commissionTotal + totals.salesTotal;

  const batches = batchesInPeriod(state.batches, range).map((batch) => ({
    id: batch.id,
    batchNumber: batch.batchNumber,
    startDate: batch.startDate,
    notes: batch.notes,
    revenue: commissionTotalForBatch(state.commissions, batch),
    cost: expenseTotalForBatch(state.lapakExpenses, batch),
  }));

  return {
    revenue,
    expense: totals.expenseTotal,
    profit: revenue - totals.expenseTotal,
    outstandingSourcing: sourcingTotals(sourcings).outstanding,
    batchTotals: batchListTotals(batches),
    recentBatches: batches.slice(0, 5),
  };
}
