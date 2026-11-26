import assert from "node:assert/strict";
import { test } from "node:test";
import { lapakOverview } from "../src/domain/lapak-overview";

const state = {
  batches: [
    { id: "b1", batchNumber: "BAT-1", startDate: "2026-11-26", notes: "Pagi" },
    { id: "b2", batchNumber: "BAT-2", startDate: "2026-11-10", notes: "Lama" },
  ],
  commissions: [
    { id: "c1", batchId: "b1", date: "2026-11-26", partner: "A", amount: 100000, note: "" },
    { id: "c2", batchId: "b2", date: "2026-11-10", partner: "B", amount: 50000, note: "" },
  ],
  lapakSales: [
    { id: "s1", date: "2026-11-26", customerName: "X", kind: "KREDIT" as const, amount: 30000, note: "", createdAt: "" },
    { id: "s2", date: "2026-11-26", customerName: "X", kind: "DEBIT" as const, amount: 99999, note: "", createdAt: "" },
  ],
  sourcings: [{ id: "p1", date: "2026-11-26", total: 200000, payment1: 50000, payment2: 0, payment3: 0 }],
  lapakExpenses: [{ id: "e1", batchId: "b1", date: "2026-11-26", expenseName: "Es", amount: 20000, notes: "" }],
} as never;

test("lapakOverview: revenue is commission plus kredit sales; debit is excluded", () => {
  const result = lapakOverview(state, { from: "2026-11-01", to: "2026-11-30" });
  assert.equal(result.revenue, 180000);
  assert.equal(result.expense, 20000);
  assert.equal(result.profit, 160000);
});

test("lapakOverview: pengadaan stays out of profit and only reports outstanding", () => {
  const result = lapakOverview(state, { from: "2026-11-01", to: "2026-11-30" });
  assert.equal(result.outstandingSourcing, 150000);
  assert.equal(result.profit, 160000);
});

test("lapakOverview: batches are filtered by period and ranked newest first", () => {
  const result = lapakOverview(state, { from: "2026-11-20", to: "2026-11-30" });
  assert.equal(result.batchTotals.count, 1);
  assert.deepEqual(result.recentBatches.map((batch) => batch.id), ["b1"]);
  assert.equal(result.batchTotals.revenue, 100000);
  assert.equal(result.batchTotals.cost, 20000);
});

test("lapakOverview: null range means all data", () => {
  const result = lapakOverview(state, null);
  assert.equal(result.batchTotals.count, 2);
  assert.equal(result.revenue, 180000);
});
