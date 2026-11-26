import assert from "node:assert/strict";
import { test } from "node:test";
import { draftAmount } from "../src/domain/form-input";
import {
  batchRecords,
  commissionInput,
  expenseInput,
  parseBatchTab,
  sumAmount,
  validateCommissionDraft,
  validateExpenseDraft,
} from "../src/domain/lapak-batch";

test("parseBatchTab accepts known tabs and falls back to komisi", () => {
  assert.equal(parseBatchTab("pengeluaran"), "pengeluaran");
  assert.equal(parseBatchTab("komisi"), "komisi");
  assert.equal(parseBatchTab("lain"), "komisi");
  assert.equal(parseBatchTab(null), "komisi");
});

test("batchRecords keeps only records of this batch, newest first", () => {
  const data = {
    commissions: [
      { id: "c1", batchId: "b1", date: "2026-11-01", partner: "A", amount: 1, note: "" },
      { id: "c2", batchId: "b1", date: "2026-11-20", partner: "B", amount: 2, note: "" },
      { id: "c3", batchId: "b2", date: "2026-11-25", partner: "C", amount: 3, note: "" },
    ],
    lapakExpenses: [
      { id: "e1", batchId: "b1", date: "2026-11-05", expenseName: "Es", amount: 5, notes: "" },
      { id: "e2", batchId: "b2", date: "2026-11-06", expenseName: "Solar", amount: 6, notes: "" },
    ],
  };
  const result = batchRecords(data as never, { id: "b1" });
  assert.deepEqual(result.commissions.map((item) => item.id), ["c2", "c1"]);
  assert.deepEqual(result.expenses.map((item) => item.id), ["e1"]);
});

test("draftAmount writes decimals with a comma so asMoney reads them back", () => {
  assert.equal(draftAmount(1500.5), "1500,5");
  assert.equal(draftAmount(-20000), "-20000");
  assert.equal(commissionInput("b1", { date: "2026-11-26", partner: " A ", amount: draftAmount(1500.5), note: "" }).amount, 1500.5);
});

test("commission draft: negative amounts are valid, zero is not", () => {
  const base = { date: "2026-11-26", partner: "Partner", note: "" };
  assert.equal(validateCommissionDraft({ ...base, amount: "-15.000" }), null);
  assert.match(validateCommissionDraft({ ...base, amount: "0" }) ?? "", /wajib diisi/);
  assert.match(validateCommissionDraft({ ...base, partner: "  ", amount: "1" }) ?? "", /Partner/);
});

test("expense draft: amount must be above zero", () => {
  const base = { date: "2026-11-26", expenseName: "Es batu", notes: "" };
  assert.equal(validateExpenseDraft({ ...base, amount: "25.000" }), null);
  assert.match(validateExpenseDraft({ ...base, amount: "-1" }) ?? "", /lebih dari nol/);
  assert.match(validateExpenseDraft({ ...base, expenseName: "", amount: "1" }) ?? "", /Nama/);
});

test("expenseInput trims text and parses the amount", () => {
  assert.deepEqual(expenseInput("b1", { date: "2026-11-26", expenseName: " Es ", amount: "1.500", notes: " x " }), {
    batchId: "b1",
    date: "2026-11-26",
    expenseName: "Es",
    amount: 1500,
    notes: "x",
  });
});

test("sumAmount adds signed amounts", () => {
  assert.equal(sumAmount([{ amount: 1000 }, { amount: -250 }]), 750);
  assert.equal(sumAmount([]), 0);
});
