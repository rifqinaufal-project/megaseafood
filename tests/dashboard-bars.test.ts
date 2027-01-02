import assert from "node:assert/strict";
import { test } from "node:test";
import { buildDashboardBars } from "../src/domain/dashboard-bars";

const sale = (date: string) => ({ date, revenue: 100, profit: 40 });

test("calendar weeks at the edges of the selected month exclude neighboring days", () => {
  const bars = buildDashboardBars(
    [sale("2026-07-31"), sale("2026-08-01"), sale("2026-08-31"), sale("2026-09-01")],
    "Bulanan",
    { from: "2026-08-01", to: "2026-08-31" },
  );
  assert.equal(bars.length, 6);
  assert.deepEqual(bars.map(({ from, to, profit }) => [from, to, profit]), [
    ["2026-08-01", "2026-08-02", 40],
    ["2026-08-03", "2026-08-09", 0],
    ["2026-08-10", "2026-08-16", 0],
    ["2026-08-17", "2026-08-23", 0],
    ["2026-08-24", "2026-08-30", 0],
    ["2026-08-31", "2026-08-31", 40],
  ]);
});

test("all-time charts use larger buckets without dropping early transactions", () => {
  const quarterly = buildDashboardBars([sale("2025-01-31"), sale("2026-04-01")], "Semua", null);
  assert.equal(quarterly.length, 6);
  assert.equal(quarterly[0].to, "2025-03-31");
  assert.equal(quarterly.at(-1)?.from, "2026-04-01");
  assert.equal(quarterly.reduce((sum, bar) => sum + bar.revenue, 0), 200);

  const yearly = buildDashboardBars([sale("2022-12-31"), sale("2026-01-01")], "Semua", null);
  assert.deepEqual(yearly.map(({ label, revenue }) => [label, revenue]), [
    ["2022", 100], ["2023", 0], ["2024", 0], ["2025", 0], ["2026", 100],
  ]);

  const longHistory = buildDashboardBars([sale("2000-01-01"), sale("2026-12-31")], "Semua", null);
  assert.ok(longHistory.length <= 12);
  assert.equal(longHistory[0].revenue, 100);
  assert.equal(longHistory.at(-1)?.revenue, 100);
});
