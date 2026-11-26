import assert from "node:assert/strict";
import { test } from "node:test";
import { lapakMonthlyReport, lapakReportTotals } from "../src/domain/lapak-report";

const state = {
  commissions: [
    { id: "c1", batchId: "b1", date: "2026-11-26", partner: "A", amount: 100000, note: "" },
    { id: "c2", batchId: "b1", date: "2026-10-05", partner: "B", amount: 40000, note: "" },
  ],
  lapakSales: [
    { id: "s1", date: "2026-11-02", customerName: "X", kind: "KREDIT" as const, amount: 30000, note: "", createdAt: "" },
    { id: "s2", date: "2026-11-03", customerName: "X", kind: "DEBIT" as const, amount: 99999, note: "", createdAt: "" },
  ],
  sourcings: [{ id: "p1", date: "2026-10-20", total: 200000, payment1: 0, payment2: 0, payment3: 0 }],
  lapakExpenses: [{ id: "e1", batchId: "b1", date: "2026-11-26", expenseName: "Es", amount: 20000, notes: "" }],
} as never;

test("lapakMonthlyReport: one row per month, newest first", () => {
  const rows = lapakMonthlyReport(state, null);
  assert.deepEqual(rows.map((row) => row.key), ["2026-11", "2026-10"]);
});

test("lapakMonthlyReport: revenue, expense, and profit per month exclude debit and pengadaan", () => {
  const [november, october] = lapakMonthlyReport(state, null);
  assert.equal(november.revenue, 130000);
  assert.equal(november.expense, 20000);
  assert.equal(november.profit, 110000);
  assert.equal(october.revenue, 40000);
  assert.equal(october.expense, 0);
  assert.equal(october.profit, 40000);
});

test("lapakMonthlyReport: range filters months outside it", () => {
  const rows = lapakMonthlyReport(state, { from: "2026-11-01", to: "2026-11-30" });
  assert.deepEqual(rows.map((row) => row.key), ["2026-11"]);
});

test("lapakReportTotals: sums the monthly rows", () => {
  const totals = lapakReportTotals(lapakMonthlyReport(state, null));
  assert.equal(totals.revenue, 170000);
  assert.equal(totals.expense, 20000);
  assert.equal(totals.profit, 150000);
});

test("lapakMonthlyReport: empty data gives no rows", () => {
  const empty = { commissions: [], lapakSales: [], sourcings: [], lapakExpenses: [] } as never;
  assert.deepEqual(lapakMonthlyReport(empty, null), []);
});
