import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createBusinessCommands } from "../src/application/use-cases/business-commands";
import { seedBusinessState, today, type BusinessState, type Invoice, type Receipt } from "../src/domain/business-state";
import { effectiveInvoiceStatus } from "../src/domain/invoice";
import {
  buildRestoReport,
  periodRange,
  reportAnchor,
  supplierBillStatus,
  supplierPayableSummary,
} from "../src/domain/resto-reports";
import WorkspacePage from "../src/presentation/dashboard/WorkspacePage";
import { RestoDashboardPage, RestoReportsPage } from "../src/presentation/dashboard/RestoReports";
import { monthBounds, monthLabel } from "../src/domain/lapak-periods";

const item = (hppTotal: number, marginQuantity: number, sellingPrice: number) => ({
  productId: "p",
  stockQuantity: 1,
  marginQuantity,
  billingQuantity: 1,
  sellingPrice,
  hpp: hppTotal,
  subtotal: sellingPrice,
  hppTotal,
  profit: sellingPrice - hppTotal,
});

function invoice(id: string, date: string, total: number, paid: number, hpp: number, margin = 0, dueDate = date): Invoice {
  const base = seedBusinessState().invoices[0];
  return {
    ...base,
    id,
    invoiceNumber: id,
    date,
    dueDate,
    total,
    subtotal: total,
    paidAmount: paid,
    outstandingAmount: total - paid,
    status: paid >= total ? "PAID" : paid > 0 ? "PARTIALLY_PAID" : "ISSUED",
    items: [item(hpp, margin, total)],
  };
}

function state(): BusinessState {
  const base = seedBusinessState();
  return {
    ...base,
    invoices: [
      invoice("A", "2026-11-10", 1000, 1000, 600),
      invoice("B", "2026-11-09", 2000, 500, 1200, 1, "2026-11-12"),
      invoice("C", "2026-10-01", 4000, 0, 3000),
    ],
    operatingExpenses: [{ ...base.operatingExpenses[0], date: "2026-11-10", category: "Logistik", amount: 100 }],
    receipts: [],
  };
}

test("Resto and Online dashboard charts show one bar per calendar week for a selected month", () => {
  const { from, to } = monthBounds(today());
  for (const channel of ["RESTAURANT", "ONLINE"] as const) {
    const business = state();
    business.invoices = [
      { ...invoice("first", from, 1000, 1000, 600), salesChannel: channel },
      { ...invoice("last", to, 2000, 2000, 1200), salesChannel: channel },
    ];
    business.operatingExpenses = [];
    const html = renderToStaticMarkup(createElement(RestoDashboardPage, { business, channel, onNavigate: () => {} }));
    const bars = (html.match(/class="resto-minimal-chart-item"/g) ?? []).length / 2;
    assert.ok(bars >= 4 && bars <= 6, `expected calendar weeks, got ${bars} bars`);
    assert.match(html, /aria-label="[^"]+: Rp 2\.000"/);
    assert.match(html, /aria-label="[^"]+: Rp 800"/);
  }
});

test("report anchor uses today even when the latest transaction is older", () => {
  const s = state();
  assert.equal(reportAnchor(s, "2026-11-17"), "2026-11-17");
  assert.equal(reportAnchor(s, "2026-11-05"), "2026-11-05");
  const range = periodRange("7d", "2026-11-10");
  assert.equal(range.start, "2026-11-04");
  assert.equal(range.previous?.end, "2026-11-03");
});

test("dashboard calendar months include complete months and compare with the preceding calendar month", () => {
  assert.deepEqual(periodRange("30d", "2026-12-13", "2024-02"), {
    start: "2024-02-01", end: "2024-02-29", previous: { start: "2024-01-01", end: "2024-01-31" },
  });
  assert.deepEqual(periodRange("30d", "2026-12-13", "2026-01").previous, { start: "2025-12-01", end: "2025-12-31" });
  const s = state();
  s.invoices.push({ ...invoice("online", "2026-11-30", 7000, 0, 0), salesChannel: "ONLINE" });
  const november = buildRestoReport(s, "30d", "2026-12-13", "RESTAURANT", "2026-11");
  assert.equal(november.metrics.revenue, 3000);
  assert.equal(november.metrics.revenueChange, -25);
  assert.equal(november.metrics.operatingExpenses, 100);
  assert.equal(november.label, "November 2026");
  assert.equal(buildRestoReport(s, "30d", "2026-12-13", "ONLINE", "2026-11").metrics.revenue, 7000);
  assert.equal(buildRestoReport(s, "30d", "2026-12-13", "RESTAURANT", "2026-10").metrics.revenue, 4000);
  assert.equal(buildRestoReport(s, "1d", "2026-12-13", "RESTAURANT", "2026-11").metrics.revenue, 0);
});

test("buildRestoReport filters by period and derives profit, receivables and overdue", () => {
  const s = state();
  const week = buildRestoReport(s, "7d", "2026-11-10");
  assert.equal(week.metrics.orders, 2);
  assert.equal(week.metrics.revenue, 3000);
  assert.equal(week.metrics.hpp, 1800);
  assert.equal(week.metrics.operatingExpenses, 100);
  assert.equal(week.metrics.netProfit, 1100);
  assert.equal(week.metrics.receivables, 1500);
  assert.equal(week.metrics.overdueCount, 0);
  assert.equal(week.metrics.paidAmount, 1500);
  assert.equal(week.daily.length, 2);
  assert.deepEqual(week.expenseByCategory, [{ category: "Logistik", amount: 100 }]);
  const all = buildRestoReport(s, "all", "2026-11-17");
  assert.equal(all.metrics.orders, 3);
  assert.equal(all.metrics.ordersChange, null);
  const empty = buildRestoReport({ ...s, invoices: [], operatingExpenses: [] }, "30d", "2026-11-17");
  assert.equal(empty.metrics.netMargin, 0);
  assert.equal(empty.daily.length, 0);
});

test("report periods use current dates, isolate receipt channels and retain all history", () => {
  const s = state();
  const receipt = (id: string, date: string, salesChannel?: "ONLINE" | "RESTAURANT"): Receipt => ({
    id, receiptNumber: id, supplierId: "s", date, items: [], subtotal: 100,
    status: "POSTED", supplierReference: "", dueDate: date, notes: "", paidAmount: 0, salesChannel,
  });
  s.receipts = [receipt("legacy", "2026-11-17"), receipt("online", "2026-11-17", "ONLINE"), receipt("old", "2026-10-01", "RESTAURANT")];
  const resto = buildRestoReport(s, "1d", "2026-11-17", "RESTAURANT");
  const online = buildRestoReport(s, "1d", "2026-11-17", "ONLINE");
  assert.equal(resto.metrics.revenue, 0);
  assert.equal(buildRestoReport(s, "7d", "2026-11-17", "RESTAURANT").metrics.revenue, 0);
  assert.equal(buildRestoReport(s, "30d", "2026-11-17", "RESTAURANT").metrics.revenue, 3000);
  assert.deepEqual(resto.receipts.map((item) => item.id), ["legacy"]);
  assert.deepEqual(online.receipts.map((item) => item.id), ["online"]);
  assert.equal(supplierPayableSummary(resto.receipts, "2026-11-17").total, 100);
  assert.deepEqual(buildRestoReport(s, "all", "2026-11-17", "RESTAURANT").receipts.map((item) => item.id), ["legacy", "old"]);
});

test("inventory valuation excludes non-stock products while sales HPP remains reportable", () => {
  const s = seedBusinessState();
  s.products[1] = { ...s.products[1], trackStock: false, manualCost: 60000, stockBalance: 999, averageHpp: 90000 };
  const report = buildRestoReport(s, "all", "2026-11-17");
  assert.equal(report.metrics.inventoryValue, s.products[0].stockBalance * s.products[0].averageHpp + s.products[2].stockBalance * s.products[2].averageHpp);
  assert.ok(report.metrics.hpp >= 0);
});

test("effectiveInvoiceStatus marks unpaid invoices past due date as overdue", () => {
  const unpaid = invoice("X", "2026-11-01", 100, 0, 0, 0, "2026-11-05");
  assert.equal(effectiveInvoiceStatus(unpaid, "2026-11-05"), "ISSUED");
  assert.equal(effectiveInvoiceStatus(unpaid, "2026-11-06"), "OVERDUE");
  assert.equal(effectiveInvoiceStatus(invoice("Y", "2026-11-01", 100, 100, 0, 0, "2026-11-05"), "2026-12-01"), "PAID");
});

test("supplier payables ignore legacy receipts without payment data", () => {
  const base = seedBusinessState();
  const receipt = (id: string, over: Partial<Receipt>): Receipt => ({
    id,
    receiptNumber: id,
    supplierId: "s",
    date: "2026-11-01",
    items: [],
    subtotal: 1000,
    status: "POSTED",
    supplierReference: "",
    dueDate: "2026-11-10",
    notes: "",
    ...over,
  } as Receipt);
  void base;
  const receipts = [
    receipt("open", { paidAmount: 400 }),
    receipt("late", { paidAmount: 0, dueDate: "2026-11-01" }),
    receipt("paid", { paidAmount: 1000 }),
    receipt("legacy", {}),
    receipt("void", { status: "CANCELLED", paidAmount: 0 }),
  ];
  assert.equal(supplierBillStatus(receipts[0], "2026-11-05"), "OPEN");
  assert.equal(supplierBillStatus(receipts[1], "2026-11-05"), "OVERDUE");
  assert.equal(supplierBillStatus(receipts[3], "2026-11-05"), "VERIFY");
  const summary = supplierPayableSummary(receipts, "2026-11-05");
  assert.equal(summary.total, 1600);
  assert.equal(summary.openCount, 2);
  assert.equal(summary.overdueCount, 1);
  assert.equal(summary.overdueAmount, 1000);
  assert.equal(summary.unverifiedCount, 1);
});

test("Resto dashboard uses the minimal overview layout", () => {
  const s = seedBusinessState();
  s.invoices[0] = { ...s.invoices[0], date: today() };
  const dash = renderToStaticMarkup(createElement(RestoDashboardPage, { business: s, onNavigate: () => {} }));
  for (const text of ["Dashboard Resto", "Order", "Pendapatan", "Laba bersih", "Piutang", "Margin bersih", "Tren penjualan", "Tren profit", "Invoice terbuka", "Yang perlu ditindaklanjuti", "Buat invoice", "Harian", "Mingguan", "Bulanan", "Semua", monthLabel(today().slice(0, 7))])
    assert.match(dash, new RegExp(text));
  assert.doesNotMatch(dash, /Stok yang perlu dipantau/);
  assert.match(dash, /class="[^"]*resto-primary-action/);
  assert.match(dash, /class="lapak-overview resto-dashboard resto-dashboard-overview resto-minimal-dashboard"/);
  assert.match(dash, /class="resto-minimal-top-grid"/);
  assert.match(dash, /class="resto-minimal-lower-grid"/);
  assert.match(dash, /class="lapak-tile resto-minimal-operations"/);
  assert.match(dash, /aria-label="Periode dashboard Resto"/);
  assert.match(dash, /aria-label="Metrik utama resto"/);
  assert.equal((dash.match(/class="lapak-tile lapak-kpi resto-dashboard-stat"/g) ?? []).length, 4);
  assert.ok(dash.includes(`aria-label="Grafik pendapatan ${monthLabel(today().slice(0, 7))}"`));
  assert.ok(dash.includes(`aria-label="Grafik profit ${monthLabel(today().slice(0, 7))}"`));
  assert.match(dash, /aria-label="Pilih bulan dashboard"/);
  const online = renderToStaticMarkup(createElement(RestoDashboardPage, { business: s, channel: "ONLINE", onNavigate: () => {} }));
  assert.match(online, /aria-label="Pilih bulan dashboard"/);
  assert.doesNotMatch(online, /Piutang|Pembayaran/);
  assert.match(dash, /class="resto-minimal-chart-track"/);
  assert.doesNotMatch(dash, /resto-dashboard-bar-track|resto-dashboard-revenue|resto-profit-insight/);
  const report = renderToStaticMarkup(createElement(RestoReportsPage, { business: s, onNotify: () => {}, onNavigate: () => {} }));
  for (const text of ["Laporan Penjualan", "Hutang Supplier", "Piutang", "Daftar Invoice Penjualan", "Export"])
    assert.match(report, new RegExp(text));
  assert.match(report, /resto-report-sales-chart/);
  assert.doesNotMatch(report, /Sales & revenue/);
  const onlineReport = renderToStaticMarkup(createElement(RestoReportsPage, { business: s, channel: "ONLINE", onNotify: () => {}, onNavigate: () => {} }));
  assert.match(onlineReport, /Laporan Pesanan/);
  assert.doesNotMatch(onlineReport, /Invoice|Piutang|Pembayaran|Jatuh tempo/);
});

test("Laporan route in the workspace renders the report page", () => {
  const f = seedBusinessState();
  const commands = createBusinessCommands(() => ({ ok: true, message: "" }) as never, () => f);
  const html = renderToStaticMarkup(
    createElement(WorkspacePage, { module: "resto", page: "Laporan", business: f, commands, onNotify: () => {} }),
  );
  assert.match(html, /Laporan Penjualan/);
});
