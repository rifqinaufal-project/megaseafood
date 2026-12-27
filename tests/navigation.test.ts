import assert from "node:assert/strict";
import { test } from "node:test";
import type { Module } from "../src/domain/dashboard";
import {
  dashboardLocationFromPath,
  dashboardPathForTarget,
  resolveDashboardRoute,
  resolveDashboardRouteParams,
  resolveWorkspacePage,
} from "../src/presentation/dashboard/workspace-routing";
import {
  moduleLabels,
  workspaceNavLabels,
} from "../src/presentation/dashboard/workspace-navigation";
import { restoreAfterRejectedPopState } from "../src/presentation/dashboard/unsaved-changes";

test("rejected browser traversal restores the active dashboard route", () => {
  let stopped = false;
  let restoredPath = "";

  restoreAfterRejectedPopState(
    { stopImmediatePropagation: () => { stopped = true; } },
    "/dashboard/online/pesanan/order-1",
    { replace: (path) => { restoredPath = path; } },
  );

  assert.equal(stopped, true);
  assert.equal(restoredPath, "/dashboard/online/pesanan/order-1");
});

test("workspace navigation has one clear menu per module", () => {
  assert.deepEqual(moduleLabels, {
    overview: "Umum",
    lapak: "Lapak",
    resto: "Resto",
    online: "Online",
  });
  assert.deepEqual(Object.keys(workspaceNavLabels), ["lapak", "resto", "online"]);
  assert.deepEqual(workspaceNavLabels.lapak, [
    "Dashboard",
    "Batch",
    "Tagihan",
    "Komisi",
    "Pengadaan",
    "Pengeluaran",
    "Dana Plastik",
  ]);
  assert.deepEqual(workspaceNavLabels.resto, [
    "Dashboard",
    "Stok",
    "Invoice",
    "Pembayaran",
    "Utang",
    "Pengeluaran",
    "Restoran",
    "Supplier",
    "Laporan",
  ]);
  assert.deepEqual(workspaceNavLabels.online, [
    "Dashboard",
    "Stok",
    "Pesanan",
    "Utang",
    "Pengeluaran",
    "Supplier",
    "Laporan",
  ]);

  for (const labels of Object.values(workspaceNavLabels)) {
    assert.equal(new Set(labels).size, labels.length);
  }
});

test("visible workspace labels resolve to their existing page implementations", () => {
  const visiblePages: Record<
    Exclude<Module, "overview">,
    Record<string, string>
  > = {
    lapak: {
      Batch: "Batches",
      Tagihan: "B2C Sales",
      Komisi: "Commission",
      Pengadaan: "Sourcing & Bengkelan",
      Pengeluaran: "Expenses",
      "Dana Plastik": "Dana Plastik",
    },
    resto: {
      Stok: "Stock, Price & Cost",
      Invoice: "Invoices",
      Pembayaran: "Payments",
      Utang: "Payables",
      Pengeluaran: "Operating Expenses",
      Restoran: "Restaurants",
      Supplier: "Suppliers",
      Laporan: "Laporan Resto",
    },
    online: {
      Stok: "Stock, Price & Cost",
      Invoice: "Invoices",
      Pesanan: "Invoices",
      Pembayaran: "Invoices",
      Utang: "Payables",
      Pengeluaran: "Operating Expenses",
      Supplier: "Suppliers",
      Laporan: "Laporan Online",
    },
  };

  for (const [module, pages] of Object.entries(visiblePages)) {
    for (const [label, implementation] of Object.entries(pages)) {
      assert.equal(
        resolveWorkspacePage(module as Exclude<Module, "overview">, label),
        implementation,
      );
    }
  }
  assert.equal(resolveWorkspacePage("resto", "Pengaturan"), "Pengaturan Resto");
});

test("legacy page aliases remain resolvable", () => {
  for (const page of [
    "Batches",
    "Expenses",
    "Commission",
    "B2C Sales",
    "Sourcing & Bengkelan",
    "Laporan Lapak",
  ]) {
    assert.equal(resolveWorkspacePage("lapak", page), page);
  }
  assert.equal(
    resolveWorkspacePage("lapak", "Pengadaan"),
    "Sourcing & Bengkelan",
  );
  // Halaman Buku Tagihan sempat tampil sebagai "Penjualan"; shortcut lama tetap jalan.
  assert.equal(resolveWorkspacePage("lapak", "Penjualan"), "B2C Sales");
  assert.equal(
    resolveWorkspacePage("lapak", "Bengkelan"),
    "Sourcing & Bengkelan",
  );
  assert.equal(resolveWorkspacePage("lapak", "Laporan"), "Laporan Lapak");
  for (const page of [
    "Stock, Price & Cost",
    "Invoices",
    "Payments",
    "Payables",
    "Operating Expenses",
    "Restaurants",
    "Suppliers",
    "Reports",
    "Laporan Resto",
  ]) {
    assert.equal(resolveWorkspacePage("resto", page), page);
  }
  assert.equal(resolveWorkspacePage("resto", "Expenses"), "Operating Expenses");
});

test("dashboard routes round-trip visible workspace navigation", () => {
  const cases = [
    ["/dashboard", { module: "lapak", page: "Dashboard" }],
    ["/dashboard/lapak", { module: "lapak", page: "Dashboard" }],
    ["/dashboard/resto", { module: "resto", page: "Dashboard" }],
    ["/dashboard/overview/aktivitas", { module: "overview", page: "Aktivitas" }],
    ["/dashboard/overview/laporan", { module: "overview", page: "Laporan" }],
    ["/dashboard/pengaturan", { module: "overview", page: "Pengaturan" }],
    ["/dashboard/lapak/batch", { module: "lapak", page: "Batch" }],
    ["/dashboard/lapak/dana-plastik", { module: "lapak", page: "Dana Plastik" }],
    [
      "/dashboard/lapak/batch/batch-42",
      { module: "lapak", page: "Batch", batchId: "batch-42" },
    ],
    [
      "/dashboard/resto/invoice/inv-1",
      { module: "resto", page: "Invoice", invoiceId: "inv-1" },
    ],
  ] as const;

  for (const [path, expected] of cases) {
    assert.deepEqual(dashboardLocationFromPath(path), expected);
  }
  assert.equal(
    dashboardPathForTarget("lapak", "Batch"),
    "/dashboard/lapak/batch",
  );
  assert.equal(
    dashboardPathForTarget("lapak", "Dana Plastik"),
    "/dashboard/lapak/dana-plastik",
  );
  assert.equal(
    dashboardPathForTarget("lapak", "Batch", undefined, "batch-42"),
    "/dashboard/lapak/batch/batch-42",
  );
  assert.equal(
    dashboardPathForTarget("resto", "Invoice", "inv-1"),
    "/dashboard/resto/invoice/inv-1",
  );
  assert.equal(dashboardPathForTarget("online", "Pesanan", "inv-1"), "/dashboard/online/pesanan/inv-1");
  for (const page of ["Stok", "Supplier", "Utang", "Pengeluaran"]) {
    assert.equal(
      dashboardPathForTarget("resto", page),
      `/dashboard/resto/${page === "Stok" ? "stok" : page === "Supplier" ? "supplier" : page === "Utang" ? "utang" : "pengeluaran"}`,
    );
    assert.equal(
      dashboardPathForTarget("online", page),
      `/dashboard/online/${page === "Stok" ? "stok" : page === "Supplier" ? "supplier" : page === "Utang" ? "utang" : "pengeluaran"}`,
    );
  }
  assert.equal(dashboardPathForTarget("overview", "Pengaturan"), "/dashboard/pengaturan");
  assert.equal(dashboardPathForTarget("resto", "Pengaturan"), "/dashboard/pengaturan");
  assert.equal(
    dashboardPathForTarget("lapak", "Komisi", undefined, "batch-42"),
    "/dashboard/lapak/komisi",
  );
  assert.equal(
    dashboardPathForTarget("resto", "Invoices"),
    "/dashboard/resto/invoice",
  );
  assert.deepEqual(dashboardLocationFromPath("/dashboard/resto/invoices"), {
    module: "resto",
    page: "Invoice",
  });
  assert.deepEqual(dashboardLocationFromPath("/dashboard/online/payments"), {
    module: "online",
    page: "Pesanan",
  });
  assert.deepEqual(dashboardLocationFromPath("/dashboard/online/pembayaran"), {
    module: "online",
    page: "Pesanan",
  });
  assert.deepEqual(dashboardLocationFromPath("/dashboard/online/pesanan/inv-1"), {
    module: "online",
    page: "Pesanan",
    invoiceId: "inv-1",
  });
  assert.deepEqual(dashboardLocationFromPath("/dashboard/resto/payments"), {
    module: "resto",
    page: "Pembayaran",
  });
});

test("general Pengaturan has its own route outside the Resto workspace", () => {
  const route = resolveDashboardRoute(["pengaturan"]);
  assert.deepEqual(route?.location, { module: "overview", page: "Pengaturan" });
  assert.equal(route?.canonicalPath, "/dashboard/pengaturan");
  assert.equal(route?.isCanonical, true);
  for (const alias of ["pengaturan", "settings", "pengaturan-resto"]) {
    const legacy = resolveDashboardRoute(["resto", alias]);
    assert.deepEqual(legacy?.location, { module: "overview", page: "Pengaturan" });
    assert.equal(legacy?.canonicalPath, "/dashboard/pengaturan");
    assert.equal(legacy?.isCanonical, false);
  }
});

test("legacy dashboard slugs resolve to canonical redirects", () => {
  const legacyRoutes = [
    ["lapak/batches", "/dashboard/lapak/batch"],
    ["lapak/b2c-sales", "/dashboard/lapak/tagihan"],
    ["resto/invoices/inv-1", "/dashboard/resto/invoice/inv-1"],
    ["resto/operating-expenses", "/dashboard/resto/pengeluaran"],
    ["resto/pengaturan", "/dashboard/pengaturan"],
    ["resto/settings", "/dashboard/pengaturan"],
    ["resto/pengaturan-resto", "/dashboard/pengaturan"],
    ["overview/pengaturan", "/dashboard/pengaturan"],
    ["overview", "/dashboard/lapak"],
  ] as const;

  for (const [segments, canonicalPath] of legacyRoutes) {
    const route = resolveDashboardRoute(segments.split("/"));
    assert.ok(route);
    assert.equal(route.isCanonical, false);
    assert.equal(route.canonicalPath, canonicalPath);
  }
  assert.equal(resolveDashboardRoute(undefined)?.canonicalPath, "/dashboard/lapak");
  assert.equal(resolveDashboardRoute(undefined)?.isCanonical, false);
});

test("Resto shared operational pages stay in Resto instead of redirecting to Online", () => {
  for (const page of ["stok", "supplier", "utang", "pengeluaran"]) {
    const route = resolveDashboardRoute(["resto", page]);
    assert.equal(route?.location.module, "resto");
    assert.equal(route?.isCanonical, true);
    assert.equal(route?.canonicalPath, `/dashboard/resto/${page}`);
  }
});

test("unknown dashboard slugs and extra segments are invalid", () => {
  for (const pathname of [
    "/dashboard/unknown",
    "/dashboard/lapak/not-a-page",
    "/dashboard/resto/invoice/inv-1/extra",
    "/dashboard/lapak/komisi/batch-42",
    "/dashboard/overview/aktivitas/extra",
    "/dashboard/overview/constructor",
    "/dashboard/pengaturan/extra",
    "/dashboard/lapak/__proto__",
  ]) {
    assert.equal(dashboardLocationFromPath(pathname), null, pathname);
  }

  assert.equal(resolveDashboardRoute(["lapak", "batch", ""]), null);
});

test("detail identifiers are accepted only by their detail routes", () => {
  assert.deepEqual(
    dashboardLocationFromPath("/dashboard/lapak/batch/batch%2F42"),
    { module: "lapak", page: "Batch", batchId: "batch/42" },
  );
  assert.deepEqual(
    dashboardLocationFromPath("/dashboard/resto/invoice/inv-1"),
    { module: "resto", page: "Invoice", invoiceId: "inv-1" },
  );
  assert.equal(
    dashboardLocationFromPath("/dashboard/lapak/komisi/batch-42"),
    null,
  );
  assert.equal(
    dashboardLocationFromPath("/dashboard/resto/pembayaran/inv-1"),
    null,
  );
  assert.equal(
    dashboardPathForTarget("lapak", "Batch", undefined, "batch/42"),
    "/dashboard/lapak/batch/batch%2F42",
  );
});

test("catch-all params preserve encoded IDs through canonical details and aliases", () => {
  const batch = resolveDashboardRouteParams(["lapak", "batch", "batch%2F42"]);
  assert.equal(batch?.location.batchId, "batch/42");
  assert.equal(batch?.canonicalPath, "/dashboard/lapak/batch/batch%2F42");

  const invoice = resolveDashboardRouteParams(["resto", "invoices", "inv%252F42"]);
  assert.equal(invoice?.location.invoiceId, "inv%2F42");
  assert.equal(invoice?.canonicalPath, "/dashboard/resto/invoice/inv%252F42");
  assert.equal(invoice?.isCanonical, false);
  assert.equal(resolveDashboardRouteParams(["resto", "invoice", "id%"]), null);
});
