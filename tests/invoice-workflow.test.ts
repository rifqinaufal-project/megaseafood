import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createBusinessCommands } from "../src/application/use-cases/business-commands";
import { seedBusinessState, type Invoice } from "../src/domain/business-state";
import {
  calculateInvoice,
  defaultDueDate,
  invoiceTransactionProfit,
  type InvoiceInput,
} from "../src/domain/invoice";
import {
  createLocalBusinessStore,
  normalizeBusinessState,
} from "../src/infrastructure/repositories/local-business-store";
import WorkspacePage from "../src/presentation/dashboard/WorkspacePage";

const line = {
  productId: "product-1",
  quantity: 2,
  marginQuantity: 0.5,
  sellingPrice: 86000,
};
const input: InvoiceInput = {
  channel: "ONLINE",
  restaurantId: "",
  customerName: "Pelanggan uji",
  date: "2026-11-11",
  dueDate: "2026-11-11",
  items: [line],
  discount: 10000,
};
const paymentInput = {
  date: "2026-11-11",
  amount: 50000,
  method: "Transfer",
  reference: "TRF-01",
};
function fixture() {
  let raw = JSON.stringify(seedBusinessState());
  let fail = false;
  let writes = 0;
  const store = createLocalBusinessStore(() => ({
    getItem: () => raw,
    setItem: (_key, value) => {
      if (fail) throw new Error("quota");
      raw = value;
      writes++;
    },
  }));
  const commands = createBusinessCommands(
    store.update,
    () => store.getSnapshot().state,
  );
  const getState = () => store.getSnapshot().state;
  const create = (value: InvoiceInput = input) => {
    const result = commands.createInvoice(value);
    assert.equal(result.ok, true, result.message);
    return getState().invoices.find((invoice) => invoice.id === result.id)!;
  };
  return {
    store,
    commands,
    getState,
    create,
    fail: (value: boolean) => {
      fail = value;
    },
    raw: () => raw,
    writes: () => writes,
  };
}
function editable(invoice: Invoice): InvoiceInput {
  return {
    channel: invoice.salesChannel,
    restaurantId: invoice.restaurantId ?? "",
    customerName: invoice.customerName,
    date: invoice.date,
    dueDate: invoice.dueDate,
    discount: invoice.discount,
    expectedRevision: invoice.revision ?? 0,
    items: invoice.items.map((item) => ({
      productId: item.productId,
      quantity: item.stockQuantity,
      marginQuantity: item.marginQuantity,
      sellingPrice: item.sellingPrice,
    })),
  };
}
const approximately = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} != ${expected}`);

test("transaction HPP snapshots do not change inventory valuation, survive edits and restore stock", () => {
  const f = fixture();
  const invoice = f.create({ ...input, items: [{ ...line, hpp: 50000 }] });
  assert.equal(invoice.items[0].hppTotal, 100000);
  assert.equal(invoice.items[0].inventoryCostTotal, 144000);
  assert.equal(f.getState().products[0].averageHpp, 72000);
  assert.equal(normalizeBusinessState(JSON.parse(f.raw())).invoices.at(-1)?.items[0].hpp, 50000);
  const invalid = JSON.parse(f.raw());
  invalid.invoices.at(-1).items[0].inventoryCostTotal = -1;
  assert.throws(() => normalizeBusinessState(invalid), /Nilai stok invoice/);
  const profit = invoiceTransactionProfit(invoice);
  f.store.update((s) => ({ ...s, products: s.products.map((p) => p.id === line.productId ? { ...p, averageHpp: 90000 } : p) }));
  assert.equal(invoiceTransactionProfit(f.getState().invoices.find((i) => i.id === invoice.id)!), profit);
  assert.equal(f.commands.updateInvoice(invoice.id, { ...editable(invoice), customerName: "Nama diperbarui" }).ok, true);
  const edited = f.getState().invoices.find((i) => i.id === invoice.id)!;
  assert.equal(edited.items[0].hpp, 50000);
  assert.equal(edited.items[0].inventoryCostTotal, 144000);
  assert.equal(f.commands.updateInvoice(invoice.id, { ...editable(edited), items: [{ ...line, hpp: 120000 }] }).ok, true);
  assert.equal(f.getState().products[0].averageHpp, 90000);
  assert.equal(f.commands.deleteInvoice(invoice.id).ok, true);
  approximately(f.getState().products[0].averageHpp, 85500);
});

test("manual HPP is snapshotted for each channel and invalid overrides are rejected", () => {
  for (const channel of ["ONLINE", "RESTAURANT"] as const) {
    const f = fixture();
    f.store.update((s) => ({ ...s, products: s.products.map((p) => p.id === line.productId ? { ...p, trackStock: false, manualCost: 30000 } : p) }));
    const value: InvoiceInput = { ...input, channel, restaurantId: channel === "RESTAURANT" ? f.getState().restaurants[0].id : "", items: [{ ...line, hpp: 45000 }] };
    const invoice = f.create(value);
    f.store.update((s) => ({ ...s, products: s.products.map((p) => p.id === line.productId ? { ...p, manualCost: 80000 } : p) }));
    assert.equal(f.commands.updateInvoice(invoice.id, editable(invoice)).ok, true);
    assert.equal(f.getState().invoices.find((i) => i.id === invoice.id)?.items[0].hpp, 45000);
    assert.equal(calculateInvoice(f.getState(), { ...value, items: [{ ...line, hpp: -1 }] }).ok, false);
    assert.equal(calculateInvoice(f.getState(), { ...value, items: [{ ...line, hpp: NaN }] }).ok, false);
  }
});

test("legacy invoice inventory cost falls back to its saved HPP", () => {
  const f = fixture();
  const invoice = f.create();
  f.store.update((s) => ({ ...s, invoices: s.invoices.map((i) => i.id === invoice.id ? { ...i, items: i.items.map((item) => ({ ...item, inventoryCostTotal: undefined })) } : i) }));
  assert.equal(f.commands.deleteInvoice(invoice.id).ok, true);
  assert.equal(f.getState().products[0].averageHpp, 72000);
  assert.equal(f.getState().products[0].stockBalance, 8);
});

test("optional online order status survives reload and never changes financial or stock data", () => {
  const f = fixture();
  const invoice = f.create(input);
  assert.equal(invoice.orderStatus, undefined);
  assert.equal(normalizeBusinessState(JSON.parse(f.raw())).invoices.at(-1)?.orderStatus, undefined);
  const before = f.getState();
  assert.equal(f.commands.updateOrderStatus(invoice.id, "CANCELLED", invoice.revision).ok, true);
  const after = f.getState();
  const current = after.invoices.find((item) => item.id === invoice.id)!;
  assert.equal(current.orderStatus, "CANCELLED");
  assert.equal(current.status, invoice.status);
  assert.equal(current.outstandingAmount, invoice.outstandingAmount);
  assert.deepEqual(after.products, before.products);
  assert.deepEqual(after.stockMovements, before.stockMovements);
  assert.deepEqual(after.payments, before.payments);
  assert.equal(normalizeBusinessState(JSON.parse(f.raw())).invoices.at(-1)?.orderStatus, "CANCELLED");
  assert.equal(f.commands.updateOrderStatus(invoice.id, "SHIPPED", invoice.revision).ok, false);
  assert.equal(f.commands.updateInvoice(invoice.id, { ...editable(current), customerName: "Nama baru" }).ok, true);
  assert.equal(f.getState().invoices.find((item) => item.id === invoice.id)?.orderStatus, "CANCELLED");
  assert.equal(f.commands.updateOrderStatus(invoice.id, undefined).ok, true);
  assert.equal(f.getState().invoices.find((item) => item.id === invoice.id)?.orderStatus, undefined);
  assert.equal(f.commands.updateOrderStatus("invoice-127", "NEW").ok, false);
  const invalid = JSON.parse(f.raw());
  invalid.invoices.at(-1).orderStatus = "INVALID";
  assert.throws(() => normalizeBusinessState(invalid), /Status pesanan/);
});

test("online orders are automatically stored as fully paid without payment records", () => {
  const f = fixture();
  const order = f.create(input);
  assert.equal(order.status, "PAID");
  assert.equal(order.paidAmount, order.total);
  assert.equal(order.outstandingAmount, 0);
  assert.equal(f.getState().payments.some((payment) => payment.invoiceId === order.id), false);
  assert.equal(f.commands.updateInvoice(order.id, { ...editable(order), discount: 0 }).ok, true);
  const updated = f.getState().invoices.find((item) => item.id === order.id)!;
  assert.equal(updated.status, "PAID");
  assert.equal(updated.outstandingAmount, 0);
});

test("online order screens distinguish order status from payment status", () => {
  const f = fixture();
  const invoice = f.create({ ...input, orderStatus: "PACKING" });
  const render = (props: Partial<Parameters<typeof WorkspacePage>[0]>) => renderToStaticMarkup(createElement(WorkspacePage, {
    module: "online", page: "Invoices", business: f.getState(), commands: f.commands, onNotify: () => {}, ...props,
  }));
  const list = render({});
  assert.match(list, /Catat Pesanan/);
  assert.match(list, /Filter status pesanan/);
  assert.doesNotMatch(list, /Invoice|Pembayaran|Piutang|Jatuh tempo/);
  assert.doesNotMatch(list, /Status Pembayaran/);
  assert.doesNotMatch(list, /Catat pembayaran/);
  assert.match(list, /Dikemas/);
  const form = render({ initialFormOpen: true });
  assert.match(form, /Pesanan baru/);
  assert.match(form, /Status pesanan \(opsional\)/);
  assert.doesNotMatch(form, /Jatuh tempo|Pembayaran/);
  const detail = render({ initialInvoiceId: invoice.id });
  assert.match(detail, /Detail pesanan/);
  assert.match(detail, /invoice-print-sheet/);
  assert.doesNotMatch(detail, /form-modal|Edit pesanan/);
  const editPage = render({ initialInvoiceId: invoice.id, initialFormOpen: true });
  assert.match(editPage, /Edit pesanan/);
  assert.match(editPage, /Simpan perubahan/);
  assert.doesNotMatch(editPage, /form-modal/);
  assert.match(list, /Tanggal/);
  assert.match(list, /Nomor Pesanan/);
  assert.match(list, /Pelanggan/);
  assert.match(list, /Ringkasan Produk/);
  assert.match(list, /Total/);
  assert.match(list, /Status Pesanan/);
  const missing = render({ initialInvoiceId: "missing-online-order" });
  assert.match(missing, /Pesanan tidak ditemukan/);
  assert.match(missing, /Kembali ke daftar pesanan/);
});

test("online screens are inside the light-theme surface scope", () => {
  const shell = readFileSync("src/presentation/dashboard/shell/DashboardShell.tsx", "utf8");
  const css = readFileSync("app/globals.css", "utf8");
  assert.match(shell, /location\?\.module === "online"/);
  assert.match(css, /\.dashboard-app\.dashboard-light \.dashboard-resto-canvas \.online-orders-workspace/);
  assert.match(css, /\.dashboard-app\.dashboard-light \.dashboard-resto-canvas \.invoice-workspace/);
});

function restaurantInvoiceInput(overrides: Partial<InvoiceInput> = {}): InvoiceInput {
  return {
    ...input,
    channel: "RESTAURANT",
    restaurantId: "restaurant-1",
    dueDate: "2026-11-25",
    ...overrides,
  };
}

test("multi-product preview is pure and matches the single atomic save", () => {
  const f = fixture();
  const before = f.getState();
  const value = {
    ...input,
    items: [
      line,
      {
        productId: "product-2",
        quantity: 1.25,
        marginQuantity: 0,
        sellingPrice: 32000,
      },
    ],
  };
  const preview = calculateInvoice(before, value);
  assert.equal(preview.ok, true);
  assert.equal(f.getState(), before);
  assert.equal(preview.subtotal, 255000);
  assert.equal(preview.total, 245000);
  const invoice = f.create(value);
  assert.equal(f.writes(), 1);
  assert.deepEqual(invoice.items, preview.items);
  assert.equal(invoice.total, preview.total);
  assert.equal(f.getState().products[0].stockBalance, 6);
  assert.equal(f.getState().products[1].stockBalance, 2.75);
  assert.equal(invoice.items[0].billingQuantity, 2.5);
  assert.equal(invoice.items[0].hppTotal, 144000);
});

test("non-stock invoices use manual HPP without stock validation, movements, or payable records", () => {
  const f = fixture();
  f.store.update((state) => ({
    ...state,
    products: state.products.map((product) => product.id === "product-2" ? { ...product, trackStock: false, manualCost: 60000 } : product),
  }));
  const invoice = f.create({
    ...input,
    items: [{ productId: "product-2", quantity: 3, marginQuantity: 0, sellingPrice: 100000 }],
    discount: 0,
  });
  assert.equal(invoice.total, 300000);
  assert.equal(invoice.items[0].hpp, 60000);
  assert.equal(invoice.items[0].hppTotal, 180000);
  assert.equal(invoice.items[0].profit, 120000);
  assert.equal(f.getState().products.find((product) => product.id === "product-2")!.stockBalance, 4);
  assert.equal(f.getState().stockMovements.length, 0);
  assert.equal(f.getState().receipts.length, 0);
  assert.equal(f.commands.updateInvoice(invoice.id, {
    ...editable(invoice),
    items: [{ productId: "product-2", quantity: 1000, marginQuantity: 0, sellingPrice: 100000 }],
  }).ok, true);
  assert.equal(f.getState().invoices.at(-1)!.items[0].hppTotal, 60000000);
  assert.equal(f.commands.deleteInvoice(invoice.id).ok, true);
  assert.equal(f.getState().products.find((product) => product.id === "product-2")!.stockBalance, 4);
  assert.equal(f.getState().stockMovements.length, 0);
});

test("Resto invoices use the shared product catalog and stock ledger", () => {
  const f = fixture();
  const sharedProduct = f.getState().products[0];
  const beforeStock = sharedProduct.stockBalance;
  const invoice = f.create({
    ...input,
    channel: "RESTAURANT",
    inventoryMode: "STOCK",
    restaurantId: "restaurant-1",
    items: [{ productId: sharedProduct.id, quantity: 1, marginQuantity: 0, sellingPrice: sharedProduct.defaultSellingPrice }],
  });
  assert.equal(invoice.items[0].productId, sharedProduct.id);
  assert.equal(invoice.items[0].hpp, sharedProduct.averageHpp);
  assert.equal(f.getState().products.find((item) => item.id === sharedProduct.id)?.stockBalance, beforeStock - 1);
});

test("mixed invoices isolate stock effects and retain historical HPP on edits", () => {
  const f = fixture();
  f.store.update((state) => ({
    ...state,
    products: state.products.map((product) => product.id === "product-2" ? { ...product, trackStock: false, manualCost: 60000 } : product),
  }));
  const invoice = f.create({
    ...input,
    items: [
      { productId: "product-1", quantity: 2, marginQuantity: 0, sellingPrice: 86000 },
      { productId: "product-2", quantity: 3, marginQuantity: 0, sellingPrice: 100000 },
    ],
    discount: 0,
  });
  assert.equal(f.getState().products.find((product) => product.id === "product-1")!.stockBalance, 6);
  assert.equal(f.getState().products.find((product) => product.id === "product-2")!.stockBalance, 4);
  assert.equal(f.getState().stockMovements.length, 1);
  f.store.update((state) => ({ ...state, products: state.products.map((product) => product.id === "product-2" ? { ...product, manualCost: 70000 } : product) }));
  assert.equal(f.commands.updateInvoice(invoice.id, { ...editable(invoice), items: [
    { productId: "product-1", quantity: 2, marginQuantity: 0, sellingPrice: 86000 },
    { productId: "product-2", quantity: 4, marginQuantity: 0, sellingPrice: 100000 },
  ] }).ok, true);
  const updated = f.getState().invoices.at(-1)!;
  assert.equal(updated.items[0].hppTotal, 144000);
  assert.equal(updated.items[1].hppTotal, 180000 + 70000);
  assert.equal(f.getState().products.find((product) => product.id === "product-1")!.stockBalance, 6);
  assert.equal(f.getState().products.find((product) => product.id === "product-2")!.stockBalance, 4);
  assert.equal(f.commands.deleteInvoice(invoice.id).ok, true);
  assert.equal(f.getState().products.find((product) => product.id === "product-1")!.stockBalance, 8);
  assert.equal(f.getState().products.find((product) => product.id === "product-2")!.stockBalance, 4);
});

test("duplicate product lines share stock validation and cannot partially save", () => {
  const f = fixture();
  const before = f.getState();
  const result = f.commands.createInvoice({
    ...input,
    items: [
      { ...line, quantity: 5 },
      { ...line, quantity: 4 },
    ],
  });
  assert.equal(result.ok, false);
  assert.match(result.message, /tersedia/);
  assert.equal(f.getState(), before);
  assert.equal(f.writes(), 0);
  const invoice = f.create({
    ...input,
    items: [
      { ...line, quantity: 4 },
      { ...line, quantity: 4 },
    ],
  });
  assert.equal(invoice.items.length, 2);
  assert.equal(f.getState().products[0].stockBalance, 0);
});

test("empty items, invalid dates, amounts, quantities and inactive products are rejected", () => {
  const f = fixture();
  const before = f.getState();
  const invalid: InvoiceInput[] = [
    { ...input, items: [] },
    { ...input, customerName: "  " },
    { ...input, dueDate: "2026-11-10" },
    { ...input, dueDate: "2026-02-30" },
    { ...input, channel: "RESTAURANT", restaurantId: "missing" },
    { ...input, discount: -1 },
    { ...input, discount: 0.5 },
    { ...input, discount: 9999999 },
    ...[0, -1, NaN, Infinity].map((quantity) => ({
      ...input,
      items: [{ ...line, quantity }],
    })),
    ...[-1, NaN, Infinity].map((marginQuantity) => ({
      ...input,
      items: [{ ...line, marginQuantity }],
    })),
    ...[0, -1, 0.5, Infinity, Number.MAX_SAFE_INTEGER].map((sellingPrice) => ({
      ...input,
      items: [{ ...line, sellingPrice }],
    })),
    { ...input, items: [{ ...line, productId: "missing" }] },
  ];
  for (const value of invalid)
    assert.equal(f.commands.createInvoice(value).ok, false);
  assert.equal(f.getState(), before);
  assert.equal(f.writes(), 0);
  const state = structuredClone(before);
  state.products[0].status = "INACTIVE";
  assert.equal(calculateInvoice(state, input).ok, false);
});

test("fractional quantities round each bill line to whole Rupiah, not stock quantities", () => {
  const f = fixture();
  const invoice = f.create({
    ...input,
    items: [
      { ...line, quantity: 0.3333, marginQuantity: 0, sellingPrice: 10001 },
    ],
    discount: 0,
  });
  assert.equal(invoice.total, 3333);
  assert.equal(f.getState().products[0].stockBalance, 7.6667);
  assert.equal(defaultDueDate("2026-12-31", 14), "2027-01-14");
});

test("invoice correction preserves number and payments while applying only stock differences", () => {
  const f = fixture();
  const original = f.create(restaurantInvoiceInput());
  assert.equal(
    f.commands.addPayment({ ...paymentInput, invoiceId: original.id }).ok,
    true,
  );
  const invoice = f.getState().invoices.at(-1)!;
  const value = {
    ...editable(invoice),
    customerName: "Koreksi",
    date: "2026-11-01",
    items: [{ ...line, quantity: 3 }],
  };
  assert.equal(f.commands.updateInvoice(invoice.id, value).ok, true);
  const updated = f.getState().invoices.at(-1)!;
  assert.equal(updated.invoiceNumber, original.invoiceNumber);
  assert.equal(updated.paidAmount, 50000);
  assert.equal(updated.total, 291000);
  assert.equal(updated.outstandingAmount, 241000);
  assert.equal(updated.status, "PARTIALLY_PAID");
  assert.equal(f.getState().payments.length, 1);
  assert.equal(f.getState().products[0].stockBalance, 5);
});

test("historical HPP survives restocking and added quantities use current HPP", () => {
  const f = fixture();
  const invoice = f.create();
  assert.equal(
    f.commands.receiveStock({
      supplierId: "supplier-1",
      date: input.date,
      productId: "product-1",
      manualWeight: 6,
      digitalWeight: 6,
      unitPurchasePrice: 120000,
      paidAmount: 0,
    }).ok,
    true,
  );
  assert.equal(f.getState().products[0].averageHpp, 96000);
  assert.equal(
    f.commands.updateInvoice(invoice.id, {
      ...editable(invoice),
      customerName: "Nama baru",
    }).ok,
    true,
  );
  assert.equal(f.getState().invoices.at(-1)!.items[0].hppTotal, 144000);
  assert.equal(f.getState().products[0].averageHpp, 96000);
  assert.equal(
    f.commands.updateInvoice(invoice.id, {
      ...editable(f.getState().invoices.at(-1)!),
      items: [{ ...line, quantity: 3 }],
    }).ok,
    true,
  );
  const updated = f.getState().invoices.at(-1)!;
  assert.equal(updated.items[0].hppTotal, 240000);
  assert.equal(f.getState().products[0].stockBalance, 11);
  assert.equal(f.getState().products[0].averageHpp, 96000);
});

test("reducing sold quantity and deleting restores historical inventory value", () => {
  const f = fixture();
  const invoice = f.create();
  f.commands.receiveStock({
    supplierId: "supplier-1",
    date: input.date,
    productId: "product-1",
    manualWeight: 6,
    digitalWeight: 6,
    unitPurchasePrice: 120000,
    paidAmount: 0,
  });
  assert.equal(
    f.commands.updateInvoice(invoice.id, {
      ...editable(invoice),
      items: [{ ...line, quantity: 1 }],
    }).ok,
    true,
  );
  assert.equal(f.getState().products[0].stockBalance, 13);
  approximately(f.getState().products[0].averageHpp, (12 * 96000 + 72000) / 13);
  assert.equal(f.commands.deleteInvoice(invoice.id).ok, true);
  assert.equal(f.getState().products[0].stockBalance, 14);
  approximately(
    f.getState().products[0].averageHpp,
    (8 * 72000 + 6 * 120000) / 14,
  );
});

test("replacing products restores removed lines and deducts added products", () => {
  const f = fixture();
  const invoice = f.create();
  const value = {
    ...editable(invoice),
    items: [
      {
        ...line,
        productId: "product-2",
        quantity: 3,
        marginQuantity: 0,
        sellingPrice: 32000,
      },
    ],
  };
  assert.equal(f.commands.updateInvoice(invoice.id, value).ok, true);
  assert.equal(f.getState().products[0].stockBalance, 8);
  assert.equal(f.getState().products[1].stockBalance, 1);
  assert.equal(f.commands.deleteInvoice(invoice.id).ok, true);
  assert.equal(f.getState().products[1].stockBalance, 4);
});

test("edits use own reserved stock but cannot oversell or undercut recorded payments", () => {
  const f = fixture();
  const invoice = f.create(restaurantInvoiceInput());
  assert.equal(
    f.commands.updateInvoice(invoice.id, {
      ...editable(invoice),
      items: [{ ...line, quantity: 8 }],
    }).ok,
    true,
  );
  let current = f.getState().invoices.at(-1)!;
  const before = f.getState();
  assert.equal(
    f.commands.updateInvoice(invoice.id, {
      ...editable(current),
      items: [{ ...line, quantity: 9 }],
    }).ok,
    false,
  );
  assert.equal(f.getState(), before);
  f.commands.addPayment({
    ...paymentInput,
    invoiceId: invoice.id,
    amount: 100000,
  });
  current = f.getState().invoices.at(-1)!;
  assert.equal(
    f.commands.updateInvoice(invoice.id, {
      ...editable(current),
      items: [{ ...line, quantity: 0.5 }],
    }).ok,
    false,
  );
  assert.equal(f.getState().products[0].stockBalance, 0);
});

test("invoice dates cannot move after recorded payment dates", () => {
  const f = fixture();
  const invoice = f.create(restaurantInvoiceInput());
  f.commands.addPayment({ ...paymentInput, invoiceId: invoice.id });
  const current = f.getState().invoices.at(-1)!;
  assert.equal(
    f.commands.updateInvoice(invoice.id, {
      ...editable(current),
      date: "2026-11-12",
      dueDate: "2026-11-12",
    }).ok,
    false,
  );
});

test("payment add/edit/delete recomputes statuses without changing inventory", () => {
  const f = fixture();
  const invoice = f.create(restaurantInvoiceInput());
  const products = f.getState().products;
  const first = f.commands.addPayment({
    ...paymentInput,
    invoiceId: invoice.id,
  });
  assert.equal(first.ok, true);
  const payment = f.getState().payments.at(-1)!;
  assert.equal(
    f.commands.updatePayment(payment.id, {
      ...paymentInput,
      invoiceId: invoice.id,
      amount: invoice.total,
      expectedRevision: payment.revision,
    }).ok,
    true,
  );
  assert.equal(f.getState().invoices.at(-1)!.status, "PAID");
  assert.equal(
    f.commands.updatePayment(payment.id, {
      ...paymentInput,
      invoiceId: invoice.id,
      amount: 100000,
    }).ok,
    true,
  );
  assert.equal(f.getState().invoices.at(-1)!.outstandingAmount, 105000);
  assert.equal(f.commands.deletePayment(payment.id).ok, true);
  assert.equal(f.getState().invoices.at(-1)!.paidAmount, 0);
  assert.equal(f.getState().invoices.at(-1)!.status, "ISSUED");
  assert.equal(f.getState().products, products);
});

test("payments reject overpay, fractional Rupiah, wrong dates, method and invoice moves", () => {
  const f = fixture();
  const invoice = f.create(restaurantInvoiceInput());
  const before = f.getState();
  for (const override of [
    { amount: invoice.total + 1 },
    { amount: 0 },
    { amount: -1 },
    { amount: 0.5 },
    { amount: NaN },
    { date: "2026-11-10" },
    { date: "invalid" },
    { method: "" },
    { invoiceId: "missing" },
  ]) {
    assert.equal(
      f.commands.addPayment({
        ...paymentInput,
        invoiceId: invoice.id,
        ...override,
      }).ok,
      false,
    );
  }
  assert.equal(f.getState(), before);
  const payment = f.commands.addPayment({
    ...paymentInput,
    invoiceId: invoice.id,
  });
  assert.equal(
    f.commands.updatePayment(payment.id!, {
      ...paymentInput,
      invoiceId: "invoice-127",
    }).ok,
    false,
  );
});

test("stale invoice and payment revisions never overwrite newer corrections", () => {
  const f = fixture();
  const invoice = f.create(restaurantInvoiceInput());
  const stale = editable(invoice);
  const payment = f.commands.addPayment({
    ...paymentInput,
    invoiceId: invoice.id,
  });
  assert.equal(f.commands.updateInvoice(invoice.id, stale).ok, false);
  assert.equal(
    f.commands.deleteInvoice(invoice.id, {
      expectedRevision: invoice.revision,
      deletePayments: true,
    }).ok,
    false,
  );
  const old = f.getState().payments.at(-1)!;
  f.commands.updatePayment(payment.id!, {
    ...paymentInput,
    invoiceId: invoice.id,
    amount: 60000,
    expectedRevision: old.revision,
  });
  assert.equal(
    f.commands.updatePayment(payment.id!, {
      ...paymentInput,
      invoiceId: invoice.id,
      expectedRevision: old.revision,
    }).ok,
    false,
  );
  assert.equal(f.commands.deletePayment(payment.id!, old.revision).ok, false);
  assert.equal(f.getState().invoices.at(-1)!.paidAmount, 60000);
});

test("paid invoice deletion needs explicit approval, restores stock, and retains numbering", () => {
  const f = fixture();
  const invoice = f.create(restaurantInvoiceInput({ inventoryMode: "STOCK" }));
  f.commands.addPayment({ ...paymentInput, invoiceId: invoice.id });
  const before = f.getState();
  assert.equal(f.commands.deleteInvoice(invoice.id).ok, false);
  assert.equal(f.getState(), before);
  assert.equal(
    f.commands.deleteInvoice(invoice.id, { deletePayments: true }).ok,
    true,
  );
  assert.equal(f.getState().payments.length, 0);
  assert.equal(f.getState().products[0].stockBalance, 8);
  assert.equal(f.create().invoiceNumber, "INV/2026/11/0002");
});

test("legacy invoice metadata correction and explicit deletion do not invent stock", () => {
  const f = fixture();
  const invoice = f.getState().invoices[0];
  const beforeProducts = f.getState().products;
  assert.equal(
    f.commands.updateInvoice(invoice.id, {
      ...editable(invoice),
      customerName: "Koreksi nama",
    }).ok,
    true,
  );
  const current = f.getState().invoices[0];
  assert.equal(current.total, invoice.total);
  assert.equal(current.paidAmount, invoice.paidAmount);
  assert.deepEqual(f.getState().products, beforeProducts);
  assert.equal(
    f.commands.updateInvoice(invoice.id, { ...editable(current), discount: 1 })
      .ok,
    false,
  );
  assert.equal(
    f.commands.updateInvoice(invoice.id, {
      ...editable(current),
      items: [line],
    }).ok,
    false,
  );
  assert.equal(
    f.commands.deleteInvoice(invoice.id, { deletePayments: true }).ok,
    false,
  );
  assert.equal(
    f.commands.deleteInvoice(invoice.id, {
      deletePayments: true,
      acknowledgeMissingItems: true,
    }).ok,
    true,
  );
  assert.deepEqual(f.getState().products, beforeProducts);
});

test("payment corrections preserve legacy paid balances with no transaction records", () => {
  const f = fixture();
  const invoice = f
    .getState()
    .invoices.find((item) => item.id === "invoice-127")!;
  f.store.update((state) => ({
    ...state,
    invoices: state.invoices.map((item) =>
      item.id === invoice.id
        ? {
            ...item,
            paidAmount: 100000,
            outstandingAmount: item.total - 100000,
            status: "PARTIALLY_PAID",
          }
        : item,
    ),
  }));
  const payment = f.commands.addPayment({
    ...paymentInput,
    invoiceId: invoice.id,
  });
  assert.equal(
    f.getState().invoices.find((item) => item.id === invoice.id)!.paidAmount,
    150000,
  );
  f.commands.updatePayment(payment.id!, {
    ...paymentInput,
    invoiceId: invoice.id,
    amount: 75000,
  });
  assert.equal(
    f.getState().invoices.find((item) => item.id === invoice.id)!.paidAmount,
    175000,
  );
  f.commands.deletePayment(payment.id!);
  assert.equal(
    f.getState().invoices.find((item) => item.id === invoice.id)!.paidAmount,
    100000,
  );
});

test("all invoice and payment correction commands roll back when persistence fails", () => {
  const f = fixture();
  const invoice = f.create(restaurantInvoiceInput({ inventoryMode: "STOCK" }));
  const payment = f.commands.addPayment({
    ...paymentInput,
    invoiceId: invoice.id,
  });
  const before = f.getState();
  const raw = f.raw();
  const current = f.getState().invoices.at(-1)!;
  f.fail(true);
  for (const save of [
    () =>
      f.commands.updateInvoice(invoice.id, {
        ...editable(current),
        items: [{ ...line, quantity: 3 }],
      }),
    () => f.commands.deleteInvoice(invoice.id, { deletePayments: true }),
    () =>
      f.commands.updatePayment(payment.id!, {
        ...paymentInput,
        invoiceId: invoice.id,
        amount: 60000,
      }),
    () => f.commands.deletePayment(payment.id!),
  ]) {
    const result = save();
    assert.equal(result.ok, false);
    assert.match(result.message, /belum disimpan/);
    assert.equal(f.getState(), before);
    assert.equal(f.raw(), raw);
  }
  f.fail(false);
  assert.equal(
    f.commands.updateInvoice(invoice.id, {
      ...editable(current),
      customerName: "Berhasil dicoba ulang",
    }).ok,
    true,
  );
});

test("missing original products block inventory correction and deletion", () => {
  const f = fixture();
  const invoice = f.create();
  f.store.update((state) => ({
    ...state,
    products: state.products.filter((item) => item.id !== "product-1"),
  }));
  assert.equal(
    f.commands.updateInvoice(invoice.id, {
      ...editable(invoice),
      items: [{ ...line, productId: "product-2" }],
    }).ok,
    false,
  );
  assert.equal(f.commands.deleteInvoice(invoice.id).ok, false);
});

test("product snapshots and revisions survive reload and reject malformed values", () => {
  const f = fixture();
  const invoice = f.create();
  const saved = normalizeBusinessState(JSON.parse(f.raw()));
  assert.equal(
    saved.invoices.at(-1)!.items[0].productName,
    "Udang Vaname 31/40",
  );
  assert.equal(saved.invoices.at(-1)!.revision, 1);
  const renamed = structuredClone(saved);
  renamed.products[0].name = "Nama produk baru";
  assert.equal(
    calculateInvoice(renamed, editable(invoice), invoice).items[0].productName,
    "Udang Vaname 31/40",
  );
  const corrupt = JSON.parse(f.raw());
  corrupt.invoices.at(-1).revision = -1;
  assert.throws(() => normalizeBusinessState(corrupt));
});

test("invoice, payment shortcuts and direct details render the specialized workspace", () => {
  const f = fixture();
  const invoice = f.create(restaurantInvoiceInput({ inventoryMode: "STOCK" }));
  const render = (props: Partial<Parameters<typeof WorkspacePage>[0]>) =>
    renderToStaticMarkup(
      createElement(WorkspacePage, {
        module: "resto",
        page: "Invoices",
        business: f.getState(),
        commands: f.commands,
        onNotify: () => {},
        ...props,
      }),
    );
  const form = render({ initialFormOpen: true });
  assert.match(form, /Invoice baru/);
  assert.match(form, /Informasi Pelanggan/);
  assert.equal((form.match(/invoice-field-full-width/g) ?? []).length, 2);
  assert.match(form, /Item Produk/);
  assert.match(form, /Tambah Item/);
  assert.match(form, /HPP transaksi/);
  assert.match(form, /aria-label="HPP item 1"/);
  assert.match(form, /Ringkasan Internal/);
  assert.match(form, /Laba Transaksi/);
  assert.match(form, /Margin timbangan/);
  assert.doesNotMatch(form, /form-modal/);
  const detail = render({ initialInvoiceId: invoice.id });
  assert.match(detail, /invoice-print-sheet/);
  assert.match(detail, /Udang Vaname/);
  assert.match(detail, /Riwayat pembayaran/);
  assert.match(detail, /Status Pembayaran/);
  assert.match(detail, /Ringkasan Internal/);
  assert.match(detail, /Laba Transaksi/);
  assert.match(detail, /Qty Stok/);
  assert.match(detail, /Harga Jual/);
  assert.match(detail, /Total tonjolan bobot/);
  assert.match(detail, /Progres pembayaran/);
  assert.match(detail, /Unduh PDF/);
  assert.match(detail, /Kirim WhatsApp/);
  assert.doesNotMatch(detail, /Cetak/);
  const list = render({});
  assert.match(list, /Total tagihan aktif/);
  assert.match(list, /Belum Lunas/);
  assert.match(list, /Jatuh Tempo/);
  assert.match(list, /Nomor Invoice/);
  assert.match(list, /Margin/);
  assert.match(list, /class="[^"]*resto-primary-action[^"]*"[^>]*>[\s\S]*Buat Invoice/);
  const payment = render({ page: "Payments", initialFormOpen: true });
  assert.match(payment, /Jumlah pembayaran/);
  assert.match(payment, /Invoice belum lunas/);
  const payments = render({ page: "Payments" });
  assert.match(payments, /Total Piutang/);
  assert.match(payments, /Pembayaran Masuk/);
  assert.match(payments, /Invoice Overdue/);
});
