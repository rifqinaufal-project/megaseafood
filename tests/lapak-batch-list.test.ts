import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isDateParam,
  parsePeriodParam,
  periodRange,
  stepPeriodAnchor,
} from "../src/domain/lapak-periods";
import {
  batchDisplayName,
  batchesInPeriod,
  batchListTotals,
} from "../src/domain/lapak-totals";

test("batchesInPeriod keeps batches inside the range, newest first", () => {
  const batches = [
    { id: "a", startDate: "2026-11-02" },
    { id: "b", startDate: "2026-11-20" },
    { id: "c", startDate: "2026-10-31" },
  ];
  const november = periodRange("Bulanan", "2026-11-15");
  assert.deepEqual(
    batchesInPeriod(batches, november).map((batch) => batch.id),
    ["b", "a"],
  );
});

test("batchesInPeriod returns every batch for Semua", () => {
  const batches = [
    { id: "a", startDate: "2026-10-01" },
    { id: "b", startDate: "2026-11-20" },
  ];
  assert.equal(batchesInPeriod(batches, periodRange("Semua", "")).length, 2);
});

test("batchDisplayName reuses notes that already start with Batch", () => {
  assert.equal(batchDisplayName("Batch Pasar Muara"), "Batch Pasar Muara");
  assert.equal(batchDisplayName("  Pasar Muara  "), "Batch Pasar Muara");
  assert.equal(batchDisplayName(""), "Batch tanpa nama");
});

test("batchListTotals sums revenue and cost and derives profit", () => {
  assert.deepEqual(
    batchListTotals([
      { revenue: 4_000_000, cost: 500_000 },
      { revenue: 1_000_000, cost: 1_750_000 },
    ]),
    { count: 2, revenue: 5_000_000, cost: 2_250_000, profit: 2_750_000 },
  );
  assert.equal(batchListTotals([]).count, 0);
});

test("stepPeriodAnchor moves by the period unit and leaves Semua alone", () => {
  assert.equal(stepPeriodAnchor("Harian", "2026-11-26", 1), "2026-11-27");
  assert.equal(stepPeriodAnchor("Mingguan", "2026-11-26", -1), "2026-11-19");
  assert.equal(stepPeriodAnchor("Bulanan", "2026-01-31", 1), "2026-02-28");
  assert.equal(stepPeriodAnchor("Semua", "2026-11-26", 1), "2026-11-26");
});

test("parsePeriodParam falls back to Harian for unknown values", () => {
  assert.equal(parsePeriodParam("Bulanan"), "Bulanan");
  assert.equal(parsePeriodParam("minggu"), "Harian");
  assert.equal(parsePeriodParam(null), "Harian");
});

test("isDateParam accepts only YYYY-MM-DD", () => {
  assert.equal(isDateParam("2026-11-26"), true);
  assert.equal(isDateParam("26-11-2026"), false);
  assert.equal(isDateParam(null), false);
});
