import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createBusinessCommands } from "../src/application/use-cases/business-commands";
import { emptyBusinessState } from "../src/domain/business-state";
import { DashboardNavigation } from "../src/presentation/dashboard/shell/DashboardNavigation";
import { DevidenDashboard } from "../src/presentation/dashboard/DevidenDashboard";

function commandsFor(initial: ReturnType<typeof emptyBusinessState>) {
  let state = initial;
  const commands = createBusinessCommands(
    (update) => { state = update(state); },
    () => state,
  );
  return commands;
}

test("Deviden dashboard renders KPIs, one three-line chart and four periods", () => {
  const business = emptyBusinessState();
  const html = renderToStaticMarkup(
    createElement(DevidenDashboard, {
      business,
      commands: commandsFor(business),
      onNavigate: () => true,
      onNotify: () => {},
      asOfDate: "2027-01-02",
    }),
  );

  assert.match(html, /<h1[^>]*>Deviden<\/h1>/);
  assert.match(html, /Total profit bersih/);
  assert.ok(html.indexOf("Ringkasan profit bersih") < html.indexOf("Grafik profit bersih gabungan"));
  assert.ok(html.indexOf("Grafik profit bersih gabungan") < html.indexOf("Rincian Deviden"));
  for (const label of ["Harian", "Mingguan", "Bulanan", "Semua", "Lapak", "Resto", "Online"]) {
    assert.ok(html.includes(label), `${label} should be visible`);
  }
  assert.match(html, /aria-pressed="true">Bulanan/);
  assert.equal(html.match(/<polyline/g)?.length, 3);
  assert.match(html, /Rp 0/);
});

test("Deviden lists the selected period expenses with kind, recipient and totals", () => {
  const business = {
    ...emptyBusinessState(),
    commissions: [
      { id: "commission", batchId: "batch", date: "2026-02-10", partner: "Mitra", amount: 1000, note: "" },
    ],
    devidenExpenses: [
      { id: "salary", date: "2026-02-11", description: "Gaji bulanan", amount: 50, kind: "Gaji" as const, recipient: "Budi" },
      { id: "thr", date: "2026-02-10", description: "THR Lebaran", amount: 125, kind: "THR" as const, recipient: "Andi" },
      { id: "jan-bonus", date: "2026-01-31", description: "Bonus", amount: 25, kind: "Bonus" as const, recipient: "Sari" },
      { id: "legacy", date: "2026-02-09", description: "Gaji lama", amount: 10 },
    ],
  };
  const html = renderToStaticMarkup(
    createElement(DevidenDashboard, {
      business,
      commands: commandsFor(business),
      onNavigate: () => true,
      onNotify: () => {},
      asOfDate: "2026-02-11",
    }),
  );

  const table = html.match(/<table\b[^>]*>[\s\S]*?<\/table>/)?.[0];
  assert.ok(table, "the Deviden ledger is a table");
  for (const heading of ["Tanggal", "Jenis", "Penerima", "Nominal", "Aksi"]) {
    assert.ok(table.includes(heading), `${heading} should be visible`);
  }
  assert.match(table, /THR[\s\S]*?Andi[\s\S]*?THR Lebaran[\s\S]*?Rp 125/);
  assert.match(table, /Gaji[\s\S]*?Budi[\s\S]*?Gaji bulanan[\s\S]*?Rp 50/);
  assert.match(table, /Lainnya[\s\S]*?Gaji lama[\s\S]*?Rp 10/);
  assert.ok(!table.includes("Sari"), "January bonus should be outside the February period");
  assert.match(table, /aria-label="Edit pengeluaran THR Lebaran"/);
  assert.match(html, /Pemasukan<\/span><strong[^>]*>Rp 1\.000/);
  assert.match(html, /Total pengeluaran<\/span><strong[^>]*>Rp 185/);
  assert.match(html, /Sisa Deviden<\/span><strong[^>]*>Rp 815/);
  assert.ok(html.includes("Tambah pengeluaran"));
});

test("Deviden stays above the workspace switcher and is active in desktop and compact navigation", () => {
  const render = (compact = false) =>
    renderToStaticMarkup(
      createElement(DashboardNavigation, {
        module: "overview",
        workspaceModule: "lapak",
        sectionPath: "/dashboard/deviden",
        compact,
        onNavigate: () => true,
      }),
    );
  const desktop = render();
  const compact = render(true);
  const activeLink = (html: string) =>
    html.match(/<a\b[^>]*>/g)?.find((anchor) => anchor.includes('aria-label="Deviden"'));

  assert.ok(desktop.indexOf("Deviden") < desktop.indexOf("Pilih workspace"));
  for (const html of [desktop, compact]) {
    const link = activeLink(html);
    assert.ok(link?.includes('href="/dashboard/deviden"'));
    assert.ok(link?.includes('aria-current="page"'));
  }
});
