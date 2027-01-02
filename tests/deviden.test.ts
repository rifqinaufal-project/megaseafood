import assert from "node:assert/strict";
import { test } from "node:test";
import { createBusinessCommands } from "../src/application/use-cases/business-commands";
import {
  emptyBusinessState,
  type BusinessState,
  type Invoice,
  type SalesChannel,
} from "../src/domain/business-state";
import { buildDevidenSummary, buildDevidenTrend, buildDevidenYearSummary } from "../src/domain/deviden";
import { normalizeBusinessState } from "../src/infrastructure/repositories/local-business-store";

const invoice = (
  id: string,
  date: string,
  salesChannel: SalesChannel,
  total: number,
  hpp: number,
  directCost: number,
): Invoice => ({
  id,
  invoiceNumber: id,
  salesChannel,
  customerName: "Pelanggan",
  date,
  dueDate: date,
  status: "PAID",
  items: hpp
    ? [{
        productId: "product",
        stockQuantity: 1,
        marginQuantity: 0,
        billingQuantity: 1,
        sellingPrice: total,
        hpp,
        subtotal: total,
        hppTotal: hpp,
        profit: total - hpp,
      }]
    : [],
  directCosts: directCost
    ? [{ id: `${id}-cost`, category: "OTHER", name: "Biaya langsung", amount: directCost }]
    : [],
  subtotal: total,
  discount: 0,
  total,
  paidAmount: total,
  outstandingAmount: 0,
});

const businessWith = (overrides: Partial<BusinessState>): BusinessState => ({
  ...emptyBusinessState(),
  ...overrides,
});

test("Deviden returns zero for every channel when the account is empty", () => {
  assert.deepEqual(
    buildDevidenSummary(emptyBusinessState(), "Bulanan", "2027-01-02"),
    { lapak: 0, resto: 0, online: 0, total: 0 },
  );
});

test("Deviden keeps channel profit separate and assigns legacy expenses to Resto", () => {
  const state = businessWith({
    commissions: [
      { id: "commission", batchId: "batch", date: "2026-06-15", partner: "Mitra", amount: 1000, note: "" },
    ],
    lapakExpenses: [
      { id: "lapak-expense", batchId: "batch", date: "2026-06-15", expenseName: "Es", amount: 200, notes: "" },
    ],
    invoices: [
      invoice("resto-invoice", "2026-06-15", "RESTAURANT", 1000, 200, 50),
      invoice("online-invoice", "2026-06-15", "ONLINE", 1000, 100, 25),
    ],
    operatingExpenses: [
      { id: "resto-expense", date: "2026-06-15", category: "Operasional", description: "Gas", amount: 100, salesChannel: "RESTAURANT" },
      { id: "online-expense", date: "2026-06-15", category: "Operasional", description: "Kurir", amount: 100, salesChannel: "ONLINE" },
      { id: "legacy-expense", date: "2026-06-15", category: "Operasional", description: "Lama", amount: 50 },
    ],
  });

  assert.deepEqual(buildDevidenSummary(state, "Bulanan", "2026-06-01"), {
    lapak: 800,
    resto: 600,
    online: 775,
    total: 2175,
  });
});

test("Deviden uses inclusive daily, Monday-to-Sunday, calendar-month and all-time ranges", () => {
  const state = businessWith({
    commissions: [
      { id: "before-week", batchId: "batch", date: "2026-12-27", partner: "Mitra", amount: 1000, note: "" },
      { id: "week-start", batchId: "batch", date: "2026-12-28", partner: "Mitra", amount: 100, note: "" },
      { id: "before-month", batchId: "batch", date: "2026-12-31", partner: "Mitra", amount: 60, note: "" },
      { id: "today", batchId: "batch", date: "2027-01-01", partner: "Mitra", amount: 50, note: "" },
      { id: "week-end", batchId: "batch", date: "2027-01-03", partner: "Mitra", amount: 200, note: "" },
      { id: "after-week", batchId: "batch", date: "2027-01-04", partner: "Mitra", amount: 400, note: "" },
      { id: "month-end", batchId: "batch", date: "2027-01-31", partner: "Mitra", amount: 70, note: "" },
      { id: "after-month", batchId: "batch", date: "2027-02-01", partner: "Mitra", amount: 80, note: "" },
    ],
    lapakExpenses: [
      { id: "week-expense", batchId: "batch", date: "2027-01-03", expenseName: "Es", amount: 20, notes: "" },
      { id: "after-week-expense", batchId: "batch", date: "2027-01-04", expenseName: "Es", amount: 2, notes: "" },
      { id: "month-end-expense", batchId: "batch", date: "2027-01-31", expenseName: "Es", amount: 10, notes: "" },
      { id: "after-month-expense", batchId: "batch", date: "2027-02-01", expenseName: "Es", amount: 5, notes: "" },
    ],
  });

  assert.equal(buildDevidenSummary(state, "Harian", "2027-01-01").total, 50);
  assert.equal(buildDevidenSummary(state, "Mingguan", "2027-01-01").total, 390);
  assert.equal(buildDevidenSummary(state, "Bulanan", "2027-01-01").total, 688);
  assert.equal(buildDevidenSummary(state, "Bulanan", "2026-12-01").total, 1160);
  assert.equal(buildDevidenSummary(state, "Semua", "2027-01-01").total, 1923);
});

test("Deviden preserves negative channel profit", () => {
  const state = businessWith({
    commissions: [
      { id: "commission", batchId: "batch", date: "2027-01-02", partner: "Mitra", amount: 100, note: "" },
    ],
    lapakExpenses: [
      { id: "expense", batchId: "batch", date: "2027-01-02", expenseName: "Es", amount: 150, notes: "" },
    ],
  });

  assert.deepEqual(buildDevidenSummary(state, "Harian", "2027-01-02"), {
    lapak: -50,
    resto: 0,
    online: 0,
    total: -50,
  });
});

test("Deviden annual ledger totals channel profit and common expenses by calendar month", () => {
  const state = businessWith({
    commissions: [
      { id: "dec-commission", batchId: "batch", date: "2026-12-31", partner: "Mitra", amount: 1000, note: "" },
      { id: "jan-commission", batchId: "batch", date: "2027-01-01", partner: "Mitra", amount: 500, note: "" },
    ],
    lapakExpenses: [
      { id: "dec-lapak-expense", batchId: "batch", date: "2026-12-31", expenseName: "Es", amount: 200, notes: "" },
      { id: "jan-lapak-expense", batchId: "batch", date: "2027-01-01", expenseName: "Es", amount: 100, notes: "" },
    ],
    invoices: [invoice("dec-resto", "2026-12-01", "RESTAURANT", 1000, 200, 100)],
    operatingExpenses: [
      { id: "dec-operational", date: "2026-12-20", category: "Operasional", description: "Listrik", amount: 100, salesChannel: "RESTAURANT" },
    ],
    devidenExpenses: [
      { id: "dec-salary", date: "2026-12-31", description: "Gaji", amount: 150 },
      { id: "jan-thr", date: "2027-01-01", description: "THR", amount: 200 },
    ],
  } as Partial<BusinessState>);

  const year = buildDevidenYearSummary(state, 2026);
  const december = year.months.find((month) => month.month === "2026-12");

  assert.equal(year.months.length, 12);
  assert.deepEqual(december, {
    month: "2026-12",
    channels: { lapak: 800, resto: 600, online: 0, total: 1400 },
    income: 1400,
    expenses: [{ id: "dec-salary", date: "2026-12-31", description: "Gaji", amount: 150 }],
    expenseTotal: 150,
    total: 1250,
  });
  assert.equal(year.months.find((month) => month.month === "2026-01")?.income, 0);
  assert.deepEqual(
    { income: year.income, expenseTotal: year.expenseTotal, total: year.total },
    { income: 1400, expenseTotal: 150, total: 1250 },
  );
});

test("Deviden expense commands validate, persist, update, and delete common expenses", () => {
  let state = emptyBusinessState();
  const commands = createBusinessCommands(
    (update) => { state = update(state); },
    () => state,
  );

  assert.equal(commands.addDevidenExpense({ date: "2026-03-01", description: "Gaji", amount: 1000, kind: "Gaji", recipient: "Arif" }).ok, true);
  const expense = state.devidenExpenses[0];
  assert.equal(expense.description, "Gaji");
  assert.equal(expense.kind, "Gaji");
  assert.equal(expense.recipient, "Arif");
  assert.equal(commands.updateDevidenExpense(expense.id, { date: "2026-03-02", description: "THR", amount: 2000, kind: "THR", recipient: "Arif" }).ok, true);
  assert.deepEqual(state.devidenExpenses[0], {
    id: expense.id,
    date: "2026-03-02",
    description: "THR",
    amount: 2000,
    kind: "THR",
    recipient: "Arif",
  });
  assert.equal(commands.updateDevidenExpense(expense.id, { date: "2026-03-02", description: "", amount: 2000 }).ok, true);
  assert.equal(state.devidenExpenses[0].recipient, "Arif");
  assert.equal(commands.deleteDevidenExpense(expense.id).ok, true);
  assert.deepEqual(state.devidenExpenses, []);

  assert.equal(commands.addDevidenExpense({ date: "2026-02-30", description: "Invalid", amount: 1 }).ok, false);
  assert.equal(commands.addDevidenExpense({ date: "2026-03-01", description: " ", amount: 1 }).ok, false);
  assert.equal(commands.addDevidenExpense({ date: "2026-03-01", description: "Gaji", amount: 0 }).ok, false);
});

test("Deviden trend returns aligned channel points for daily, weekly, monthly and all periods", () => {
  const state = businessWith({
    commissions: [
      { id: "jan", batchId: "batch", date: "2027-01-01", partner: "Mitra", amount: 100, note: "" },
      { id: "feb", batchId: "batch", date: "2027-02-02", partner: "Mitra", amount: 200, note: "" },
    ],
  });

  const daily = buildDevidenTrend(state, "Harian", "2027-01-01", "2027-02-02");
  assert.equal(daily.length, 1);
  assert.equal(daily[0].lapak, 100);

  const weekly = buildDevidenTrend(state, "Mingguan", "2027-01-01", "2027-02-02");
  assert.equal(weekly.length, 7);
  assert.equal(weekly[0].lapak, 0);
  assert.equal(weekly[4].lapak, 100);
  assert.equal(weekly.at(-1)?.lapak, 0);

  const monthly = buildDevidenTrend(state, "Bulanan", "2027-02-01", "2027-02-02");
  assert.equal(monthly.length, 28);
  assert.equal(monthly[1].lapak, 200);

  const all = buildDevidenTrend(state, "Semua", "2027-02-02", "2027-02-02");
  assert.equal(all.length, 2);
  assert.deepEqual(all.map((point) => [point.key, point.label, point.lapak, point.resto, point.online]), [
    ["2027-01", "Jan 2027", 100, 0, 0],
    ["2027-02", "Feb 2027", 200, 0, 0],
  ]);
});

test("Deviden expense collection migrates as empty in legacy business data", () => {
  const legacy: Record<string, unknown> = { ...emptyBusinessState() };
  delete legacy.devidenExpenses;

  assert.deepEqual(normalizeBusinessState(legacy).devidenExpenses, []);
});
