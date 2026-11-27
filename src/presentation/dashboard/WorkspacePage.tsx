"use client";

import {
  Fragment,
  FormEvent,
  useId,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import {
  ArrowUpRight,
  Download,
  ChevronDown,
  Edit2,
  Filter,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { Module } from "@/src/domain/dashboard";
import type { AuthAccount } from "@/src/domain/auth-account";
import { recentSuggestions } from "@/src/domain/suggestions";
import {
  formatRupiah,
  today,
  type BusinessState,
} from "@/src/domain/business-state";
import type { BusinessCommands } from "@/src/application/use-cases/business-commands";
import { receiptOutstanding } from "@/src/domain/business-integrity";
import {
  DANA_PLASTIK_LABELS,
  danaPlastikMovement,
  danaPlastikTotals,
  type DanaPlastikInput,
} from "@/src/domain/dana-plastik";
import { resolveWorkspacePage } from "@/src/presentation/dashboard/workspace-routing";
import {
  groupByDay,
  groupByMonth,
  inRange,
  periodRange,
  type DateRange,
  type LapakPeriod,
} from "@/src/domain/lapak-periods";
import LapakPeriodControl from "@/src/presentation/dashboard/LapakPeriodControl";
import SummaryStats from "@/src/presentation/dashboard/components/SummaryStats";
import WorkspaceHeader from "@/src/presentation/dashboard/components/WorkspaceHeader";
import { Cell, Table } from "@/src/presentation/dashboard/resto-ui";
import InvoiceWorkspace from "@/src/presentation/dashboard/InvoiceWorkspace";
import TagihanWorkspace from "@/src/presentation/dashboard/TagihanWorkspace";
import { RestoReportsPage } from "@/src/presentation/dashboard/RestoReports";
import { RestoSettingsPage } from "@/src/presentation/dashboard/RestoSettings";
import {
  ExpensesPage,
  PayablesPage,
  RestaurantsPage,
  StockPage,
  SuppliersPage,
} from "@/src/presentation/dashboard/RestoPages";

type Notify = (message: string, tone?: "success" | "error" | "info") => void;

const subscribeToNothing = () => () => {};
const portalReadyOnClient = () => true;
const portalReadyOnServer = () => false;

type WorkspacePageProps = {
  module: Module;
  page: string;
  business: BusinessState;
  accountUsers?: AuthAccount[];
  commands: BusinessCommands;
  onNotify: Notify;
  onNavigate?: (
    module: Module,
    page: string,
    openForm?: boolean,
    invoiceId?: string,
    batchId?: string,
    formPage?: string,
  ) => void;
  initialFormOpen?: boolean;
  initialFormPage?: string;
  initialCreateBatch?: boolean;
  initialInvoiceId?: string;
  initialBatchId?: string;
  initialPeriod?: LapakPeriod;
};

type FormValue = Record<string, string>;
type EditRecord = { page: string; id: string };

const danaPlastikOptions = Object.entries(DANA_PLASTIK_LABELS).map(
  ([value, label]) => ({ value, label }),
);

const money = (amount: number) => `Rp ${formatRupiah(amount)}`;
const asNumber = (value: string) => Number(value) || 0;
const asMoney = (value: string) =>
  Number(value.replace(/\./g, "").replace(",", ".")) || 0;
const moneyFields = new Set([
  "amount",
  "unitCost",
  "paidAmount",
  "price",
  "payment1",
  "payment2",
  "payment3",
  "sellingPrice",
  "unitPurchasePrice",
  "discount",
]);

const pageMeta: Record<
  string,
  { title: string; description: string; action: string }
> = {
  Aktivitas: {
    title: "Aktivitas bisnis",
    description: "Semua catatan transaksi terbaru dari workspace bisnis kamu.",
    action: "Catat aktivitas",
  },
  Laporan: {
    title: "Laporan global",
    description:
      "Ringkasan gabungan Lapak dan Resto & Online berdasarkan periode.",
    action: "Export laporan",
  },
  Batches: {
    title: "Batch Lapak",
    description: "Kelola batch dan seluruh transaksi yang terkait dengannya.",
    action: "Buat batch",
  },
  Commission: {
    title: "Komisi Lapak",
    description: "Catat pendapatan komisi dari supplier atau pedagang.",
    action: "Tambah komisi",
  },
  "Dana Plastik": {
    title: "Dana Plastik",
    description: "Catat pemasukan dan pengeluaran Dana Plastik.",
    action: "Tambah transaksi",
  },
  "Sourcing & Bengkelan": {
    title: "Pengadaan & Bengkelan",
    description:
      "Catat pengadaan dari supplier atau bengkelan sebagai alur mandiri di luar batch.",
    action: "Tambah pengadaan",
  },
  "B2C Sales": {
    title: "Rekap Buku Tagihan",
    description:
      "Buku tagihan per customer: kredit penjualan, debit pembayaran, dan restan berjalan.",
    action: "Tambah tagihan",
  },
  Expenses: {
    title: "Pengeluaran Lapak",
    description: "Kelola biaya operasional yang terkait dengan batch Lapak.",
    action: "Tambah pengeluaran",
  },
  "Operating Expenses": {
    title: "Pengeluaran Resto & Online",
    description:
      "Catat biaya operasional Resto & Online tanpa mencampur data Lapak.",
    action: "Tambah pengeluaran",
  },
  "Laporan Lapak": {
    title: "Laporan Lapak",
    description:
      "Analisis komisi, pengadaan, penjualan, biaya, dan profit Lapak.",
    action: "Export laporan",
  },
  "Stock, Price & Cost": {
    title: "Stok & produk",
    description:
      "Kelola produk, penerimaan stok, HPP rata-rata, dan harga jual.",
    action: "Terima stok",
  },
  Invoices: {
    title: "Invoice",
    description:
      "Buat invoice restoran atau order online dengan kalkulasi HPP dan stock.",
    action: "Buat invoice/order",
  },
  Payments: {
    title: "Pembayaran & piutang",
    description: "Catat pembayaran dan pantau outstanding customer.",
    action: "Catat pembayaran",
  },
  Payables: {
    title: "Utang supplier",
    description: "Pantau tagihan dari penerimaan stok Resto & Online.",
    action: "Catat penerimaan stok",
  },
  Restaurants: {
    title: "Restoran",
    description: "Kelola customer restoran dan termin pembayaran.",
    action: "Tambah restoran",
  },
  Suppliers: {
    title: "Supplier",
    description: "Kelola supplier dan histori penerimaan stok.",
    action: "Tambah supplier",
  },
  Reports: {
    title: "Laporan Resto & Online",
    description: "Analisis invoice, profit, piutang, utang supplier, dan stok.",
    action: "Export laporan",
  },
  "Pengaturan Resto": {
    title: "Pengaturan",
    description: "Profil bisnis, pengguna, dan audit log.",
    action: "Simpan",
  },
  "Laporan Resto": {
    title: "Laporan Resto & Online",
    description: "Analisis invoice, profit, piutang, utang supplier, dan stok.",
    action: "Export laporan",
  },
  Notes: {
    title: "Private Notes",
    description:
      "Catatan internal yang hanya tersimpan di workspace lokal ini.",
    action: "Tambah catatan",
  },
  Settings: {
    title: "Settings",
    description:
      "Pengaturan lokal untuk demo browser dan preferensi workspace.",
    action: "Simpan pengaturan",
  },
};

function fieldLabel(key: string) {
  if (key === "paidAmount") return "Sudah dibayar";
  const labels: Record<string, string> = {
    sourceType: "Sumber",
    customerName: "Nama",
    name: "Nama",
    type: "Jenis",
    weight: "Bobot",
    price: "Harga",
    total: "Jumlah",
    payment1: "Pembayaran 1",
    payment1Date: "Tanggal pembayaran 1",
    payment2: "Pembayaran 2",
    payment2Date: "Tanggal pembayaran 2",
    payment3: "Pembayaran 3",
    payment3Date: "Tanggal pembayaran 3",
    productName: "Produk",
    quantity: "Qty",
    unit: "Satuan",
    date: "Tanggal",
    sellingPrice: "Kredit / nilai tagihan",
    unitCost: "Harga modal",
    note: "Catatan",
  };
  if (labels[key]) return labels[key];
  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (value) => value.toUpperCase());
}

function Field({
  name,
  label = fieldLabel(name),
  value,
  onChange,
  type = "text",
  options,
  suggestions,
  placeholder,
  required = false,
  readOnly = false,
}: {
  name: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  options?: { label: string; value: string }[];
  suggestions?: string[];
  placeholder?: string;
  required?: boolean;
  readOnly?: boolean;
}) {
  const isMoney = moneyFields.has(name);
  const listId = useId();
  return (
    <label className="form-field">
      <span>
        {label}
        {isMoney ? " (Rp)" : ""}
        {required ? " *" : ""}
      </span>
      {options ? (
        <select
          required={required}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">Pilih {label.toLowerCase()}</option>
          {options.map((option) => (
            <option value={option.value} key={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          required={required}
          list={suggestions?.length ? listId : undefined}
          type={isMoney ? "text" : type}
          step={type === "number" ? "any" : undefined}
          inputMode={isMoney ? "numeric" : undefined}
          checked={type === "checkbox" ? value !== "false" : undefined}
          value={isMoney ? formatRupiah(value) : value}
          readOnly={readOnly}
          onChange={(event) =>
            onChange(
              type === "checkbox"
                ? (event.target.checked ? "true" : "false")
                : isMoney ? formatRupiah(event.target.value) : event.target.value,
            )
          }
          placeholder={placeholder}
        />
      )}
      {!!suggestions?.length && (
        <datalist id={listId}>
          {suggestions.map((suggestion) => (
            <option key={suggestion} value={suggestion} />
          ))}
        </datalist>
      )}
    </label>
  );
}

function ModalForm({
  page,
  state,
  commands,
  onClose,
  onNotify,
  initialBatchId,
  editRecord,
}: {
  page: string;
  state: BusinessState;
  commands: BusinessCommands;
  onClose: () => void;
  onNotify: Notify;
  initialBatchId?: string;
  editRecord?: EditRecord;
}) {
  const isDanaPlastik = page === "Dana Plastik";
  const isMultiItem = [
    "Expenses",
    "Commission",
    "Sourcing & Bengkelan",
    "Dana Plastik",
  ].includes(page);
  const createItem = (): FormValue => ({
    date: today(),
    batchId: initialBatchId ?? "",
    customerName: "",
    sourceType: "BENGKELAN",
    unit: "kg",
    weight: "1",
    payment1: "0",
    payment1Date: "",
    payment2: "0",
    payment2Date: "",
    payment3: "0",
    payment3Date: "",
    quantity: "1",
    marginQuantity: "0",
    discount: "0",
  });
  const [form, setForm] = useState<FormValue>({
    date: today(),
    startDate: today(),
    batchId: initialBatchId ?? "",
    unit: "kg",
    digitalWeight: "0",
    manualWeight: "0",
    quantity: "1",
    marginQuantity: "0",
    discount: "0",
    paymentTermDays: "14",
  });
  const existingItem =
    editRecord?.page === "Commission"
      ? state.commissions.find((item) => item.id === editRecord.id)
      : editRecord?.page === "Expenses"
        ? state.lapakExpenses.find((item) => item.id === editRecord.id)
        : editRecord?.page === "Sourcing & Bengkelan"
          ? state.sourcings.find((item) => item.id === editRecord.id)
          : editRecord?.page === "Dana Plastik"
            ? state.danaPlastik.find((item) => item.id === editRecord.id)
            : undefined;
  const initialItem = existingItem
    ? {
        ...createItem(),
        ...Object.fromEntries(
          Object.entries(existingItem).map(([key, value]) => [
            key,
            String(value ?? ""),
          ]),
        ),
      }
    : createItem();
  const [items, setItems] = useState<FormValue[]>([initialItem]);
  const portalReady = useSyncExternalStore(
    subscribeToNothing,
    portalReadyOnClient,
    portalReadyOnServer,
  );
  const set = (key: string, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));
  const setItem = (index: number, key: string, value: string) =>
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [key]: value } : item,
      ),
    );
  const batches = state.batches;
  const products = state.products.filter(
    (product) => product.status === "ACTIVE" && (page !== "Stock, Price & Cost" || product.trackStock !== false),
  );
  const suppliers = state.suppliers.filter(
    (supplier) => supplier.status === "ACTIVE",
  );

  const validateItem = (item: FormValue) => {
    const needsBatch = ["Commission", "Expenses"].includes(page);
    const batch = batches.find((candidate) => candidate.id === item.batchId);
    if (needsBatch && !batch) return "Pilih batch Lapak yang tersedia";
    if (
      page === "Commission" &&
      (!item.partner?.trim() || asMoney(item.amount || "") === 0)
    )
      return "Partner dan jumlah komisi wajib diisi; komisi boleh positif atau negatif";
    if (
      page === "Expenses" &&
      (!item.expenseName?.trim() || asMoney(item.amount || "") <= 0)
    )
      return "Nama dan jumlah pengeluaran wajib diisi";
    if (
      page === "Sourcing & Bengkelan" &&
      (!item.name?.trim() ||
        !item.type?.trim() ||
        asNumber(item.weight || "0") <= 0 ||
        asMoney(item.price || "") <= 0 ||
        asMoney(item.payment1 || "") < 0 ||
        asMoney(item.payment2 || "") < 0 ||
        asMoney(item.payment3 || "") < 0)
    )
      return "Nama, jenis, bobot, dan harga pengadaan wajib valid";
    return null;
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isMultiItem) {
      const invalidIndex = items.findIndex((item) => validateItem(item));
      if (invalidIndex >= 0) {
        onNotify(
          `Item ${invalidIndex + 1}: ${validateItem(items[invalidIndex])}`,
          "error",
        );
        return;
      }
      const saved = commands.runTransaction((commands) => {
        for (const [index, item] of items.entries()) {
          let result = { ok: false, message: "Item belum didukung" };
          if (page === "Commission") {
            const input = {
              batchId: item.batchId,
              date: item.date || today(),
              partner: item.partner || "",
              amount: asMoney(item.amount || ""),
              note: item.note || "",
            };
            result = editRecord
              ? commands.updateCommission(editRecord.id, input)
              : commands.addCommission(input);
          }
          if (page === "Sourcing & Bengkelan") {
            const input = {
              date: item.date || today(),
              sourceType: (item.sourceType || "BENGKELAN") as
                "SUPPLIER" | "BENGKELAN",
              name: item.name || "",
              type: item.type || "",
              weight: asNumber(item.weight || "0"),
              unit: item.unit || "kg",
              price: asMoney(item.price || ""),
              payment1: asMoney(item.payment1 || ""),
              payment1Date: item.payment1Date || "",
              payment2: asMoney(item.payment2 || ""),
              payment2Date: item.payment2Date || "",
              payment3: asMoney(item.payment3 || ""),
              payment3Date: item.payment3Date || "",
              note: item.note || "",
            };
            result = editRecord
              ? commands.updateSourcing(editRecord.id, input)
              : commands.addSourcing(input);
          }
          if (page === "Expenses") {
            const input = {
              batchId: item.batchId,
              date: item.date || today(),
              expenseName: item.expenseName || "",
              amount: asMoney(item.amount || ""),
              notes: item.notes || "",
            };
            result = editRecord
              ? commands.updateLapakExpense(editRecord.id, input)
              : commands.addLapakExpense(input);
          }
          if (isDanaPlastik) {
            const input = {
              kind: item.kind as DanaPlastikInput["kind"],
              date: item.date,
              amount: asMoney(item.amount || ""),
              note: item.note ?? "",
            };
            result = editRecord
              ? commands.updateDanaPlastik(editRecord.id, input)
              : commands.addDanaPlastik(input);
          }
          if (!result.ok) {
            return {
              ok: false,
              message: `Item ${index + 1}: ${result.message}`,
            };
          }
        }
        return {
          ok: true,
          message: editRecord
            ? "Data berhasil diperbarui"
            : `${items.length} item berhasil disimpan`,
        };
      });
      onNotify(saved.message, saved.ok ? "success" : "error");
      if (saved.ok) onClose();
      return;
    }
    let result = { ok: false, message: "Form belum didukung" };
    if (page === "Batches")
      result = commands.createBatch({
        startDate: form.startDate || today(),
        notes: form.notes || "",
      });
    if (page === "Produk")
      result = commands.addProduct({
        sku: form.sku || "",
        name: form.name || "",
        category: form.category || "",
        unit: form.unit || "kg",
        sellingPrice: asMoney(form.sellingPrice || ""),
        trackStock: form.trackStock !== "false",
        manualCost: asMoney(form.manualCost || ""),
        minimumStock: asNumber(form.minimumStock || "0"),
      });
    if (page === "Suppliers")
      result = commands.addSupplier({
        name: form.name || "",
        contactName: form.contactName || "",
        phone: form.phone || "",
      });
    if (page === "Restaurants")
      result = commands.addRestaurant({
        name: form.name || "",
        contactName: form.contactName || "",
        phone: form.phone || "",
        paymentTermDays: asNumber(form.paymentTermDays || "0"),
      });
    if (page === "Stock, Price & Cost")
      result = commands.receiveStock({
        supplierId: form.supplierId || "",
        date: form.date || today(),
        productId: form.productId || "",
        manualWeight: asNumber(form.manualWeight || "0"),
        digitalWeight: asNumber(form.digitalWeight || "0"),
        unitPurchasePrice: asMoney(form.unitPurchasePrice || ""),
        paidAmount: asMoney(form.paidAmount || ""),
      });
    if (page === "Operating Expenses")
      result = commands.addOperatingExpense({
        date: form.date || today(),
        category: form.category || "",
        description: form.description || "",
        amount: asMoney(form.amount || ""),
      });
    if (page === "Notes")
      result = commands.addNote({
        title: form.title || "",
        content: form.content || "",
      });
    onNotify(result.message, result.ok ? "success" : "error");
    if (result.ok) onClose();
  };

  const renderSourcingPayment = (
    item: FormValue,
    index: number,
    paymentNumber: 1 | 2 | 3,
  ) => {
    const amountKey = `payment${paymentNumber}`;
    const dateKey = `payment${paymentNumber}Date`;
    return (
      <div className="sourcing-payment-block" key={amountKey}>
        <div className="sourcing-payment-heading">
          <strong>Tahap pembayaran {paymentNumber}</strong>
          <span>{paymentNumber === 1 ? "Pembayaran awal" : "Opsional"}</span>
        </div>
        <div className="sourcing-payment-fields">
          <Field
            name={amountKey}
            type="number"
            value={item[amountKey] || ""}
            onChange={(value) => setItem(index, amountKey, value)}
          />
          <Field
            name={dateKey}
            type="date"
            value={item[dateKey] || ""}
            onChange={(value) => setItem(index, dateKey, value)}
          />
        </div>
      </div>
    );
  };

  const renderSourcingFields = (item: FormValue, index: number) => (
    <div className="sourcing-form-sections">
      <section className="sourcing-form-section">
        <div className="sourcing-form-section-heading">
          <strong>Detail pengadaan</strong>
          <span>Isi sumber, barang atau pekerjaan, serta nilainya.</span>
        </div>
        <div className="form-grid sourcing-detail-grid">
          <Field
            name="date"
            type="date"
            value={item.date || ""}
            onChange={(value) => setItem(index, "date", value)}
          />
          <Field
            name="sourceType"
            options={[
              { label: "Bengkelan", value: "BENGKELAN" },
              { label: "Supplier", value: "SUPPLIER" },
            ]}
            value={item.sourceType || "BENGKELAN"}
            onChange={(value) => setItem(index, "sourceType", value)}
          />
          <Field
            name="name"
            suggestions={recentSuggestions(
              state.sourcings.map((entry) => entry.name),
            )}
            value={item.name || ""}
            onChange={(value) => setItem(index, "name", value)}
            placeholder="Nama supplier atau bengkelan"
          />
          <Field
            name="type"
            suggestions={recentSuggestions(
              state.sourcings.map((entry) => entry.type),
            )}
            value={item.type || ""}
            onChange={(value) => setItem(index, "type", value)}
            placeholder="Jenis seafood / pekerjaan"
          />
          <Field
            name="weight"
            type="number"
            value={item.weight || ""}
            onChange={(value) => setItem(index, "weight", value)}
          />
          <Field
            name="unit"
            value={item.unit || "kg"}
            onChange={(value) => setItem(index, "unit", value)}
          />
          <Field
            name="price"
            type="number"
            value={item.price || ""}
            onChange={(value) => setItem(index, "price", value)}
          />
          <Field
            name="total"
            type="number"
            value={String(
              asNumber(item.weight || "0") * asMoney(item.price || ""),
            )}
            onChange={() => {}}
            readOnly
          />
        </div>
      </section>
      <section className="sourcing-form-section">
        <div className="sourcing-form-section-heading">
          <strong>Pembayaran</strong>
          <span>
            Nominal dan tanggal selalu disimpan sebagai satu pasangan.
          </span>
        </div>
        <div className="sourcing-payment-list">
          {([1, 2, 3] as const).map((paymentNumber) =>
            renderSourcingPayment(item, index, paymentNumber),
          )}
        </div>
      </section>
      <section className="sourcing-form-section sourcing-note-section">
        <Field
          name="note"
          value={item.note || ""}
          onChange={(value) => setItem(index, "note", value)}
          placeholder="Catatan tambahan"
        />
      </section>
    </div>
  );

  const renderItemFields = (item: FormValue, index: number) => (
    <div
      className={`form-item-card${page === "Sourcing & Bengkelan" ? " sourcing-form-item" : ""}`}
      key={`item-${index}`}
    >
      <div className="form-item-heading">
        <strong>
          {page === "Sourcing & Bengkelan" ? "Pengadaan" : `Item ${index + 1}`}
        </strong>
        {items.length > 1 && (
          <button
            className="text-link"
            type="button"
            onClick={() =>
              setItems((current) =>
                current.filter((_, itemIndex) => itemIndex !== index),
              )
            }
          >
            Hapus
          </button>
        )}
      </div>
      {page === "Sourcing & Bengkelan" ? (
        renderSourcingFields(item, index)
      ) : (
        <div className="form-grid">
          {page !== "B2C Sales" && !isDanaPlastik && (
            <Field
              name="batchId"
              options={batches.map((batch) => ({
                label: batch.batchNumber,
                value: batch.id,
              }))}
              value={item.batchId || ""}
              onChange={(value) => setItem(index, "batchId", value)}
            />
          )}
          {isDanaPlastik && (
            <Field
              name="kind"
              label="Jenis transaksi"
              options={danaPlastikOptions}
              value={item.kind ?? ""}
              onChange={(value) => setItem(index, "kind", value)}
              required
            />
          )}
          <Field
            name="date"
            type="date"
            value={item.date || ""}
            onChange={(value) => setItem(index, "date", value)}
            required={isDanaPlastik}
          />
          {isDanaPlastik && (
            <>
              <Field
                name="amount"
                label="Jumlah"
                value={item.amount ?? ""}
                onChange={(value) => setItem(index, "amount", value)}
                placeholder="0"
                required
              />
              <Field
                name="note"
                value={item.note ?? ""}
                onChange={(value) => setItem(index, "note", value)}
                placeholder="Catatan (opsional)"
              />
            </>
          )}
          {page === "Commission" && (
            <>
              <Field
                name="partner"
                suggestions={recentSuggestions(
                  state.commissions.map((entry) => entry.partner),
                )}
                value={item.partner || ""}
                onChange={(value) => setItem(index, "partner", value)}
                placeholder="Nama supplier atau pedagang"
              />
              <Field
                name="amount"
                type="number"
                value={item.amount || ""}
                onChange={(value) => setItem(index, "amount", value)}
                placeholder="0"
              />
            </>
          )}
          {page === "Expenses" && (
            <>
              <Field
                name="expenseName"
                suggestions={recentSuggestions(
                  state.lapakExpenses.map((entry) => entry.expenseName),
                )}
                value={item.expenseName || ""}
                onChange={(value) => setItem(index, "expenseName", value)}
                placeholder="Es, plastik, transportasi..."
              />
              <Field
                name="amount"
                type="number"
                value={item.amount || ""}
                onChange={(value) => setItem(index, "amount", value)}
                placeholder="0"
              />
              <Field
                name="notes"
                suggestions={recentSuggestions(
                  state.lapakExpenses.map((entry) => entry.notes),
                )}
                value={item.notes || ""}
                onChange={(value) => setItem(index, "notes", value)}
                placeholder="Catatan"
              />
            </>
          )}
        </div>
      )}
    </div>
  );

  const renderSingleFields = () => {
    if (page === "Batches")
      return (
        <>
          <Field
            name="startDate"
            type="date"
            value={form.startDate || ""}
            onChange={(value) => set("startDate", value)}
          />
          <Field
            name="notes"
            value={form.notes || ""}
            onChange={(value) => set("notes", value)}
            placeholder="Catatan batch"
          />
        </>
      );
    if (page === "Produk")
      return (
        <>
          <Field
            name="sku"
            value={form.sku || ""}
            onChange={(value) => set("sku", value)}
            placeholder="UDG-001"
          />
          <Field
            name="name"
            value={form.name || ""}
            onChange={(value) => set("name", value)}
            placeholder="Nama produk"
          />
          <Field
            name="category"
            value={form.category || ""}
            onChange={(value) => set("category", value)}
            placeholder="Udang, Cumi..."
          />
          <Field
            name="unit"
            value={form.unit || "kg"}
            onChange={(value) => set("unit", value)}
          />
          <Field
            name="sellingPrice"
            type="number"
            value={form.sellingPrice || ""}
            onChange={(value) => set("sellingPrice", value)}
          />
          <Field
            name="trackStock"
            type="checkbox"
            value={form.trackStock === "false" ? "false" : "true"}
            onChange={(value) => set("trackStock", value)}
          />
          {form.trackStock !== "false" && (
            <Field
              name="minimumStock"
              type="number"
              value={form.minimumStock || ""}
              onChange={(value) => set("minimumStock", value)}
            />
          )}
          {form.trackStock === "false" && (
            <Field
              name="manualCost"
              type="number"
              value={form.manualCost || ""}
              onChange={(value) => set("manualCost", value)}
            />
          )}
        </>
      );
    if (page === "Suppliers")
      return (
        <>
          <Field
            name="name"
            value={form.name || ""}
            onChange={(value) => set("name", value)}
            placeholder="Nama supplier"
          />
          <Field
            name="contactName"
            value={form.contactName || ""}
            onChange={(value) => set("contactName", value)}
            placeholder="Nama kontak"
          />
          <Field
            name="phone"
            value={form.phone || ""}
            onChange={(value) => set("phone", value)}
            placeholder="08..."
          />
        </>
      );
    if (page === "Restaurants")
      return (
        <>
          <Field
            name="name"
            value={form.name || ""}
            onChange={(value) => set("name", value)}
            placeholder="Nama restoran"
          />
          <Field
            name="contactName"
            value={form.contactName || ""}
            onChange={(value) => set("contactName", value)}
            placeholder="Nama kontak"
          />
          <Field
            name="phone"
            value={form.phone || ""}
            onChange={(value) => set("phone", value)}
            placeholder="08..."
          />
          <Field
            name="paymentTermDays"
            type="number"
            value={form.paymentTermDays || "14"}
            onChange={(value) => set("paymentTermDays", value)}
          />
        </>
      );
    if (page === "Stock, Price & Cost")
      return (
        <>
          <Field
            name="supplierId"
            options={suppliers.map((supplier) => ({
              label: supplier.name,
              value: supplier.id,
            }))}
            value={form.supplierId || ""}
            onChange={(value) => set("supplierId", value)}
          />
          <Field
            name="productId"
            options={products.map((product) => ({
              label: product.trackStock === false ? `${product.name} · non-stok` : `${product.name} · stok ${product.stockBalance} ${product.unit}`,
              value: product.id,
            }))}
            value={form.productId || ""}
            onChange={(value) => set("productId", value)}
          />
          <Field
            name="date"
            type="date"
            value={form.date || ""}
            onChange={(value) => set("date", value)}
          />
          <Field
            name="manualWeight"
            type="number"
            value={form.manualWeight || ""}
            onChange={(value) => set("manualWeight", value)}
          />
          <Field
            name="digitalWeight"
            type="number"
            value={form.digitalWeight || ""}
            onChange={(value) => set("digitalWeight", value)}
          />
          <Field
            name="unitPurchasePrice"
            type="number"
            value={form.unitPurchasePrice || ""}
            onChange={(value) => set("unitPurchasePrice", value)}
          />
          <Field
            name="paidAmount"
            value={form.paidAmount ?? ""}
            onChange={(value) => set("paidAmount", value)}
            required
            placeholder="Isi 0 jika belum dibayar"
          />
          <p className="modal-copy">
            Total penerimaan{" "}
            {money(
              asNumber(form.digitalWeight || "0") *
                asMoney(form.unitPurchasePrice || ""),
            )}
            . Isi jumlah yang benar-benar sudah dibayar; sisa tagihan otomatis
            menjadi utang supplier.
          </p>
        </>
      );
    if (page === "Operating Expenses")
      return (
        <>
          <Field
            name="date"
            type="date"
            value={form.date || ""}
            onChange={(value) => set("date", value)}
          />
          <Field
            name="category"
            value={form.category || ""}
            onChange={(value) => set("category", value)}
            placeholder="Logistik, listrik..."
          />
          <Field
            name="description"
            value={form.description || ""}
            onChange={(value) => set("description", value)}
            placeholder="Deskripsi"
          />
          <Field
            name="amount"
            type="number"
            value={form.amount || ""}
            onChange={(value) => set("amount", value)}
          />
        </>
      );
    if (page === "Notes")
      return (
        <>
          <Field
            name="title"
            value={form.title || ""}
            onChange={(value) => set("title", value)}
            placeholder="Judul catatan"
          />
          <label className="form-field">
            <span>Content</span>
            <textarea
              value={form.content || ""}
              onChange={(event) => set("content", event.target.value)}
              placeholder="Tulis catatan internal..."
              rows={5}
            />
          </label>
        </>
      );
    return (
      <>
        <Field
          name="date"
          type="date"
          value={form.date || ""}
          onChange={(value) => set("date", value)}
        />
        <Field
          name="category"
          value={form.category || ""}
          onChange={(value) => set("category", value)}
          placeholder="Kategori"
        />
        <Field
          name="amount"
          type="number"
          value={form.amount || ""}
          onChange={(value) => set("amount", value)}
        />
      </>
    );
  };

  const modal = (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className="form-modal"
        role="dialog"
        aria-modal="true"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <p className="eyebrow">
              {editRecord
                ? "Edit data"
                : isMultiItem
                  ? `${items.length} item transaksi`
                  : "Local workspace"}
            </p>
            <h2>
              {editRecord
                ? `Edit ${pageMeta[page]?.title ?? "data"}`
                : (pageMeta[page]?.action ?? "Tambah data")}
            </h2>
          </div>
          <button
            className="icon-button"
            aria-label="Tutup"
            type="button"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
        <p className="modal-copy">
          {editRecord
            ? "Perbaiki data yang tersimpan lalu simpan perubahan."
            : isMultiItem
              ? "Tambahkan beberapa item sekaligus, lalu simpan dalam satu proses."
              : "Data tersimpan di browser ini."}
        </p>
        <form onSubmit={submit}>
          {isMultiItem ? (
            <>
              <div className="multi-item-list">
                {items.map(renderItemFields)}
              </div>
              {!editRecord && (
                <button
                  className="secondary-outline-button add-item-button"
                  type="button"
                  onClick={() =>
                    setItems((current) => [...current, createItem()])
                  }
                >
                  <Plus size={16} /> Tambah item
                </button>
              )}
            </>
          ) : (
            <div className="form-grid">{renderSingleFields()}</div>
          )}
          <div className="modal-actions">
            <button
              className="secondary-outline-button"
              type="button"
              onClick={onClose}
            >
              Batal
            </button>
            <button className="primary-button" type="submit">
              <Plus size={16} />{" "}
              {editRecord
                ? "Simpan perubahan"
                : isMultiItem
                  ? `Simpan ${items.length} item`
                  : "Simpan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
  return portalReady ? createPortal(modal, document.body) : modal;
}

function getRows(page: string, state: BusinessState) {
  if (page === "Batches")
    return {
      columns: ["Nomor batch", "Tanggal mulai", "Catatan", "Aksi"],
      rows: state.batches.map((batch) => [
        batch.batchNumber,
        batch.startDate,
        batch.notes,
        batch.id,
      ]),
    };
  if (page === "Commission")
    return {
      columns: ["Tanggal", "Supplier / Pedagang", "Batch", "Jumlah", "Catatan"],
      rows: state.commissions.map((item) => [
        item.date,
        item.partner,
        state.batches.find((batch) => batch.id === item.batchId)?.batchNumber ??
          "-",
        money(item.amount),
        item.note || "-",
      ]),
    };
  if (page === "Sourcing & Bengkelan")
    return {
      columns: [
        "Tanggal",
        "Sumber",
        "Nama",
        "Jenis",
        "Bobot",
        "Harga",
        "Jumlah",
        "Pembayaran 1 (Rp)",
        "Tanggal pembayaran 1",
        "Pembayaran 2 (Rp)",
        "Tanggal pembayaran 2",
        "Pembayaran 3 (Rp)",
        "Tanggal pembayaran 3",
        "Sisa",
        "Catatan",
      ],
      rows: state.sourcings.map((item) => [
        item.date,
        item.sourceType === "BENGKELAN" ? "Bengkelan" : "Supplier",
        item.name,
        item.type,
        `${item.weight} ${item.unit}`,
        money(item.price),
        money(item.total),
        money(item.payment1),
        item.payment1Date || "-",
        money(item.payment2),
        item.payment2Date || "-",
        money(item.payment3),
        item.payment3Date || "-",
        money(item.total - item.payment1 - item.payment2 - item.payment3),
        item.note,
      ]),
    };
  if (page === "Expenses")
    return {
      columns: ["Tanggal", "Kategori", "Batch", "Jumlah", "Catatan"],
      rows: state.lapakExpenses.map((item) => [
        item.date,
        item.expenseName,
        state.batches.find((batch) => batch.id === item.batchId)?.batchNumber ??
          "-",
        money(item.amount),
        item.notes || "-",
      ]),
    };
  if (page === "Produk")
    return {
      columns: [
        "SKU",
        "Nama produk",
        "Kategori",
        "Mode",
        "Stok",
        "HPP",
        "Harga jual",
      ],
      rows: state.products.map((item) => [
        item.sku,
        item.name,
        item.category,
        item.trackStock === false ? "Non-stok" : "Stok",
        item.trackStock === false ? "—" : `${item.stockBalance} ${item.unit}`,
        money(item.trackStock === false ? (item.manualCost ?? 0) : item.averageHpp),
        money(item.defaultSellingPrice),
      ]),
    };
  if (page === "Suppliers")
    return {
      columns: ["Nama supplier", "Kontak", "Telepon", "Status"],
      rows: state.suppliers.map((item) => [
        item.name,
        item.contactName,
        item.phone,
        item.status,
      ]),
    };
  if (page === "Restaurants")
    return {
      columns: ["Nama restoran", "Kontak", "Telepon", "Term", "Status"],
      rows: state.restaurants.map((item) => [
        item.name,
        item.contactName,
        item.phone,
        `${item.paymentTermDays} hari`,
        item.status,
      ]),
    };
  if (page === "Stock, Price & Cost")
    return {
       columns: ["Produk", "Mode", "Stok", "Minimum", "HPP", "Status"],
       rows: state.products.map((item) => [
         item.name,
         item.trackStock === false ? "Non-stok" : "Stok",
         item.trackStock === false ? "—" : `${item.stockBalance} ${item.unit}`,
         item.trackStock === false ? "—" : `${item.minimumStock} ${item.unit}`,
         money(item.trackStock === false ? (item.manualCost ?? 0) : item.averageHpp),
         item.trackStock === false ? "Non-stok" : item.stockBalance <= item.minimumStock ? "Menipis" : "Aman",
      ]),
    };
  if (page === "Invoices")
    return {
      columns: ["Nomor", "Channel", "Customer", "Tanggal", "Total", "Status"],
      rows: state.invoices.map((item) => [
        item.invoiceNumber,
        item.salesChannel,
        item.customerName,
        item.date,
        money(item.total),
        item.status,
      ]),
    };
  if (page === "Payments")
    return {
      columns: ["Tanggal", "Invoice", "Metode", "Referensi", "Jumlah"],
      rows: state.payments.map((item) => [
        item.date,
        state.invoices.find((invoice) => invoice.id === item.invoiceId)
          ?.invoiceNumber ?? "-",
        item.method,
        item.reference || "-",
        money(item.amount),
      ]),
    };
  if (page === "Operating Expenses")
    return {
      columns: ["Tanggal", "Kategori", "Deskripsi", "Jumlah"],
      rows: state.operatingExpenses.map((item) => [
        item.date,
        item.category,
        item.description,
        money(item.amount),
      ]),
    };
  if (page === "Notes")
    return {
      columns: ["Judul", "Isi", "Dibuat"],
      rows: state.notes.map((item) => [
        item.title,
        item.content,
        item.createdAt.slice(0, 10),
      ]),
    };
  if (page === "Payables")
    return {
      columns: [
        "Supplier",
        "Penerimaan",
        "Tanggal",
        "Total",
        "Dibayar",
        "Sisa utang",
        "Status",
      ],
      rows: state.receipts.map((item) => {
        const outstanding = receiptOutstanding(item);
        return [
          state.suppliers.find((supplier) => supplier.id === item.supplierId)
            ?.name ?? "Supplier tidak ditemukan",
          item.receiptNumber,
          item.date,
          money(item.subtotal),
          item.paidAmount === undefined
            ? "Belum diketahui"
            : money(item.paidAmount),
          outstanding === null ? "Belum diketahui" : money(outstanding),
          outstanding === null
            ? "Perlu verifikasi"
            : outstanding === 0
              ? "Lunas"
              : "Belum lunas",
        ];
      }),
    };
  if (
    page === "Reports" ||
    page === "Laporan" ||
    page === "Laporan Lapak" ||
    page === "Laporan Resto"
  )
    return {
      columns: ["Nama laporan", "Periode", "Ringkasan", "Status"],
      rows: [
        ["Sales & revenue", "Bulan ini", "Export CSV tersedia", "Siap"],
        ["Profit & cost", "Bulan ini", "Per module", "Siap"],
        ["Receivables / payables", "Bulan ini", "Outstanding tracking", "Siap"],
      ],
    };
  return {
    columns: ["Item", "Detail", "Status"],
    rows: [
      ["Workspace lokal", "Browser storage aktif", "Aktif"],
      ["Data source", "LocalStorage", "Demo"],
    ],
  };
}

function BatchCreateWorkspace({
  commands,
  onNotify,
  onCreated,
  onUpdated,
  onCreateAndAdd,
  onCancel,
  initialBatch,
}: {
  commands: BusinessCommands;
  onNotify: Notify;
  onCreated?: (batchId: string) => void;
  onUpdated?: () => void;
  onCreateAndAdd?: (
    page: string,
    input: { startDate: string; notes: string },
  ) => void;
  onCancel: () => void;
  initialBatch?: BusinessState["batches"][number];
}) {
  const [form, setForm] = useState<FormValue>({
    startDate: initialBatch?.startDate ?? today(),
    notes: initialBatch?.notes ?? "",
  });
  const input = {
    startDate: form.startDate || today(),
    notes: form.notes || "",
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = initialBatch
      ? commands.updateBatch(initialBatch.id, input)
      : commands.createBatch(input);
    onNotify(result.message, result.ok ? "success" : "error");
    if (!result.ok) return;
    if (initialBatch) onUpdated?.();
    else if (result.id) onCreated?.(result.id);
  };
  const transactionActions = [
    ["Expenses", "Catat pengeluaran"],
    ["Commission", "Catat komisi"],
  ];
  return (
    <div className="workspace-page batch-create-workspace">
      <button className="back-link" type="button" onClick={onCancel}>
        ← Kembali ke daftar batch
      </button>
      <div className="workspace-page-head batch-create-head">
        <div>
          <p className="eyebrow">
            Lapak / {initialBatch ? "Edit batch" : "Batch baru"}
          </p>
          <h1>{initialBatch ? initialBatch.batchNumber : "Batch baru"}</h1>
          <p>
            {initialBatch
              ? "Perbaiki informasi batch yang sudah tersimpan."
              : "Isi data batch, lalu langsung catat seluruh transaksi dari workspace ini."}
          </p>
        </div>
        {!initialBatch && (
          <div className="batch-detail-actions">
            {transactionActions.map(([page, label]) => (
              <button
                className="secondary-outline-button"
                type="button"
                key={page}
                onClick={() => onCreateAndAdd?.(page, input)}
              >
                <Plus size={15} /> {label}
              </button>
            ))}
          </div>
        )}
      </div>
      <section className="panel batch-create-info">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Informasi batch</p>
            <h2>Data utama</h2>
          </div>
        </div>
        <form id="batch-create-form" onSubmit={submit}>
          <div className="form-grid">
            <Field
              name="startDate"
              type="date"
              value={form.startDate}
              onChange={(value) =>
                setForm((current) => ({ ...current, startDate: value }))
              }
            />
            <Field
              name="notes"
              value={form.notes}
              onChange={(value) =>
                setForm((current) => ({ ...current, notes: value }))
              }
              placeholder="Contoh: Pasar Muara Baru, shift pagi"
            />
          </div>
        </form>
      </section>
      {!initialBatch && (
        <div className="batch-create-transactions">
          <section className="panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Transaksi batch</p>
                <h2>Pengeluaran</h2>
              </div>
              <span className="resource-count">0 transaksi</span>
            </div>
            <div className="empty-state">
              Belum ada pengeluaran. Gunakan tombol “Catat pengeluaran” di
              header.
            </div>
          </section>
          <section className="panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Transaksi batch</p>
                <h2>Komisi</h2>
              </div>
              <span className="resource-count">0 transaksi</span>
            </div>
            <div className="empty-state">
              Belum ada komisi. Gunakan tombol “Catat komisi” di header.
            </div>
          </section>
        </div>
      )}
      <div className="modal-actions batch-create-actions">
        <button
          className="secondary-outline-button"
          type="button"
          onClick={onCancel}
        >
          Batal
        </button>
        <button
          className="primary-button"
          type="submit"
          form="batch-create-form"
        >
          <Plus size={16} />{" "}
          {initialBatch ? "Simpan perubahan" : "Simpan batch & buka workspace"}
        </button>
      </div>
    </div>
  );
}

function BatchListPage({
  state,
  onCreate,
  onOpen,
  onEdit,
  onDelete,
  initialPeriod = "Harian",
}: {
  state: BusinessState;
  onCreate: () => void;
  onOpen: (id: string) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  initialPeriod?: LapakPeriod;
}) {
  const [period, setPeriod] = useState<LapakPeriod>(initialPeriod);
  const [anchor, setAnchor] = useState(today());
  const range = useMemo(() => periodRange(period, anchor), [period, anchor]);
  // A batch belongs to the period its start date falls in; "Semua" keeps the whole list grouped by month.
  const visible = state.batches.filter((batch) =>
    inRange(batch.startDate, range),
  );
  const revenueOf = (batchId: string) =>
    state.commissions
      .filter((item) => item.batchId === batchId)
      .reduce((sum, item) => sum + item.amount, 0);
  const costOf = (batchId: string) =>
    state.lapakExpenses
      .filter((item) => item.batchId === batchId)
      .reduce((sum, item) => sum + item.amount, 0);
  const months = groupByMonth(
    visible,
    (batch) => batch.startDate,
    (batch) => revenueOf(batch.id),
  ).map((month) => ({
    ...month,
    days: groupByDay(
      month.items,
      (batch) => batch.startDate,
      (batch) => revenueOf(batch.id),
    ),
  }));
  return (
    <div className="workspace-page">
      <WorkspaceHeader
        eyebrow="Lapak / Batch"
        title="Batch Lapak"
        description="Lihat pendapatan dan biaya untuk setiap batch."
        actions={
          <button className="primary-button" type="button" onClick={onCreate}>
            <Plus size={16} /> Buat batch
          </button>
        }
      />
      <div className="lapak-period-toolbar">
        <LapakPeriodControl
          period={period}
          anchor={anchor}
          onPeriod={setPeriod}
          onAnchor={setAnchor}
          showAnchor
          variant="bar"
        />
      </div>
      <section className="panel resource-panel">
        <div className="panel-heading">
          <div>
            <h2>Daftar batch</h2>
          </div>
          <span className="resource-count">
            {visible.length} batch · {months.length} bulan
          </span>
        </div>
        {visible.length > 0 ? (
          months.map((month) => (
            <section
              className="lapak-month"
              key={month.key || "no-date"}
              aria-label={`Batch ${month.label}`}
            >
              <div className="lapak-month-head">
                <div>
                  <h2>{month.label}</h2>
                  <small>{month.items.length} batch</small>
                </div>
                <div className="lapak-month-figures">
                  <span>
                    <small>Pendapatan</small>
                    <b>{money(month.total)}</b>
                  </span>
                </div>
              </div>
              <div className="table-wrap batch-table-wrap">
                <table
                  className="batch-list-table"
                  aria-label={`Daftar batch Lapak ${month.label}`}
                >
                  <thead>
                    <tr>
                      <th scope="col">Batch</th>
                      <th scope="col">Pendapatan</th>
                      <th scope="col">Biaya</th>
                      <th scope="col">Profit</th>
                      <th scope="col" className="batch-actions-heading">
                        Aksi
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {month.days
                      .flatMap((day) => day.items)
                      .map((batch) => {
                      const commissionRevenue = revenueOf(batch.id);
                      const expenseCost = costOf(batch.id);
                      const note = batch.notes.trim();
                      const batchName = note
                        ? /^batch\b/i.test(note)
                          ? note
                          : `Batch ${note}`
                        : "Batch tanpa nama";

                      return (
                        <tr
                          className="batch-table-row"
                          key={batch.id}
                          role="link"
                          tabIndex={0}
                          aria-label={`Buka detail ${batch.batchNumber}`}
                          onClick={() => onOpen(batch.id)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              onOpen(batch.id);
                            }
                          }}
                        >
                          <td className="batch-table-identity">
                            <strong>{batch.batchNumber}</strong>
                            <small>{batchName}</small>
                          </td>
                          <td className="batch-table-amount">
                            {money(commissionRevenue)}
                          </td>
                          <td className="batch-table-amount">
                            {money(expenseCost)}
                          </td>
                          <td
                            className={`batch-table-amount ${commissionRevenue - expenseCost < 0 ? "is-debit" : "is-settled"}`}
                          >
                            {money(commissionRevenue - expenseCost)}
                          </td>
                          <td>
                            <div
                              className="batch-table-actions"
                              onKeyDown={(event) => event.stopPropagation()}
                            >
                              <button
                                className="text-link"
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  onOpen(batch.id);
                                }}
                              >
                                Lihat detail
                              </button>
                              <button
                                className="icon-button"
                                type="button"
                                aria-label={`Edit ${batch.batchNumber}`}
                                title={`Edit ${batch.batchNumber}`}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  onEdit(batch.id);
                                }}
                              >
                                <Edit2 size={15} />
                              </button>
                              <button
                                className="icon-button danger-button"
                                type="button"
                                aria-label={`Hapus ${batch.batchNumber}`}
                                title={`Hapus ${batch.batchNumber}`}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  onDelete(batch.id);
                                }}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                      })}
                  </tbody>
                </table>
              </div>
            </section>
          ))
        ) : (
          <div className="empty-state">
            {period === "Semua"
              ? "Belum ada batch."
              : "Tidak ada batch pada periode ini."}
          </div>
        )}
      </section>
    </div>
  );
}

function BatchDetail({
  batchId,
  state,
  onBack,
  onAdd,
  onEdit,
  onDelete,
}: {
  batchId: string;
  state: BusinessState;
  onBack: () => void;
  onAdd: (page: string) => void;
  onEdit: (page: string, id: string) => void;
  onDelete: (page: string, id: string) => void;
}) {
  const batch = state.batches.find((item) => item.id === batchId);
  if (!batch)
    return (
      <div className="empty-state">
        Batch tidak ditemukan.{" "}
        <button className="text-link" type="button" onClick={onBack}>
          Kembali ke daftar batch
        </button>
      </div>
    );
  // Detail batch selalu menampilkan seluruh transaksi yang terkait dengan batch ini.
  const commissions = state.commissions
    .filter((item) => item.batchId === batch.id)
    .sort((a, b) => b.date.localeCompare(a.date));
  const expenses = state.lapakExpenses
    .filter((item) => item.batchId === batch.id)
    .sort((a, b) => b.date.localeCompare(a.date));
  const commissionTotal = commissions.reduce(
    (sum, item) => sum + item.amount,
    0,
  );
  const expenseTotal = expenses.reduce((sum, item) => sum + item.amount, 0);
  // A batch only groups commission and expense records; sales are a standalone ledger.
  const actions = [
    ["Expenses", "Tambah pengeluaran"],
    ["Commission", "Tambah komisi"],
  ];
  return (
    <div className="batch-detail">
      <button className="back-link" type="button" onClick={onBack}>
        ← Semua batch
      </button>
      <div className="batch-detail-head">
        <div>
          <p className="eyebrow">Lapak / Batch</p>
          <h1>{batch.batchNumber}</h1>
          <p>{batch.startDate} · Batch</p>
          <strong className="batch-detail-note">
            {batch.notes || "Tanpa catatan"}
          </strong>
        </div>
        <div className="batch-detail-actions">
          {actions.map(([page, label]) => (
            <button
              className="secondary-outline-button"
              type="button"
              key={page}
              onClick={() => onAdd(page)}
            >
              <Plus size={15} /> {label}
            </button>
          ))}
          <button
            className="primary-button batch-export-button"
            type="button"
            onClick={() => window.print()}
          >
            <Download size={15} /> Export PDF
          </button>
        </div>
      </div>
      <SummaryStats
        className="batch-summary-stats"
        stats={[
          {
            label: "Komisi",
            value: money(commissionTotal),
            detail: `${commissions.length} catatan`,
          },
          {
            label: "Total biaya",
            value: money(expenseTotal),
            detail: `${expenses.length} catatan`,
          },
        ]}
      />
      <div className="batch-detail-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Transaksi batch</p>
              <h2>Pengeluaran</h2>
            </div>
            <span className="resource-count">{expenses.length} data</span>
          </div>
          {expenses.length ? (
            <div className="batch-item-list batch-detail-items">
              {expenses.map((item) => (
                <div className="batch-item" key={item.id}>
                  <div>
                    <strong>{item.expenseName}</strong>
                    <small>
                      {item.date} · {item.notes || "Tanpa catatan"}
                    </small>
                  </div>
                  <b>{money(item.amount)}</b>
                  <div className="item-actions">
                    <button
                      className="icon-button"
                      type="button"
                      aria-label="Edit pengeluaran"
                      onClick={() => onEdit("Expenses", item.id)}
                    >
                      <Edit2 size={15} />
                    </button>
                    <button
                      className="icon-button danger-button"
                      type="button"
                      aria-label="Hapus pengeluaran"
                      onClick={() => onDelete("Expenses", item.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              Belum ada pengeluaran untuk batch ini.
            </div>
          )}
        </section>
        <section className="panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Transaksi batch</p>
              <h2>Komisi</h2>
            </div>
            <span className="resource-count">{commissions.length} data</span>
          </div>
          {commissions.length ? (
            <div className="batch-item-list batch-detail-items">
              {commissions.map((item) => (
                <div className="batch-item" key={item.id}>
                  <div>
                    <strong>{item.partner}</strong>
                    <small>
                      {item.date} · {item.note || "Tanpa catatan"}
                    </small>
                  </div>
                  <b>{money(item.amount)}</b>
                  <div className="item-actions">
                    <button
                      className="icon-button"
                      type="button"
                      aria-label="Edit komisi"
                      onClick={() => onEdit("Commission", item.id)}
                    >
                      <Edit2 size={15} />
                    </button>
                    <button
                      className="icon-button danger-button"
                      type="button"
                      aria-label="Hapus komisi"
                      onClick={() => onDelete("Commission", item.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">Belum ada komisi untuk batch ini.</div>
          )}
        </section>
      </div>
    </div>
  );
}

function SourcingWorkspacePage({
  state,
  onAdd,
  onExport,
  onEdit,
  onDelete,
  onPayment,
  onNotify,
  initialPeriod = "Harian",
}: {
  state: BusinessState;
  initialPeriod?: LapakPeriod;
  onAdd: () => void;
  onExport: () => void;
  onEdit: (page: string, id: string) => void;
  onDelete: (page: string, id: string) => void;
  onPayment: (
    id: string,
    paymentNumber: 1 | 2 | 3,
    input: { amount: number; date: string },
  ) => { ok: boolean; message: string };
  onNotify: Notify;
}) {
  const [editingPayment, setEditingPayment] = useState<{
    id: string;
    paymentNumber: 1 | 2 | 3;
  } | null>(null);
  const [paymentDraft, setPaymentDraft] = useState({ amount: "", date: "" });
  const [expandedSourcing, setExpandedSourcing] = useState<string | null>(null);
  const [period, setPeriod] = useState<LapakPeriod>(initialPeriod);
  const [anchor, setAnchor] = useState(today());
  const range = useMemo(() => periodRange(period, anchor), [period, anchor]);
  // Harian/mingguan/bulanan narrow the list; "Semua" keeps the whole book grouped by month.
  const rows = [...state.sourcings]
    .filter((item) => inRange(item.date, range))
    .sort((a, b) => b.date.localeCompare(a.date) || b.sequence - a.sequence);
  const months = groupByMonth(
    rows,
    (item) => item.date,
    (item) => item.total,
  ).map((month) => {
    const paid = month.items.reduce(
      (sum, item) => sum + item.payment1 + item.payment2 + item.payment3,
      0,
    );
    return {
      ...month,
      days: groupByDay(
        month.items,
        (item) => item.date,
        (item) => item.total,
      ),
      paid,
      outstanding: month.total - paid,
    };
  });
  const total = rows.reduce((sum, item) => sum + item.total, 0);
  const paid = rows.reduce(
    (sum, item) => sum + item.payment1 + item.payment2 + item.payment3,
    0,
  );
  const outstanding = total - paid;
  const beginPayment = (
    item: BusinessState["sourcings"][number],
    paymentNumber: 1 | 2 | 3,
  ) => {
    setEditingPayment({ id: item.id, paymentNumber });
    setPaymentDraft({
      amount: formatRupiah(String(item[`payment${paymentNumber}`])),
      date: item[`payment${paymentNumber}Date`],
    });
  };
  const finishPayment = (
    item: BusinessState["sourcings"][number],
    paymentNumber: 1 | 2 | 3,
    amount: number,
    date: string,
  ) => {
    const result = onPayment(item.id, paymentNumber, { amount, date });
    onNotify(result.message, result.ok ? "success" : "error");
    if (result.ok) setEditingPayment(null);
  };
  const renderPaymentCell = (
    item: BusinessState["sourcings"][number],
    paymentNumber: 1 | 2 | 3,
  ) => {
    const amount = item[`payment${paymentNumber}`];
    const date = item[`payment${paymentNumber}Date`];
    const isEditing =
      editingPayment?.id === item.id &&
      editingPayment.paymentNumber === paymentNumber;
    if (isEditing) {
      return (
        <div className="sourcing-inline-payment-editor">
          <label>
            <span>Nominal</span>
            <input
              aria-label={`Nominal pembayaran ${paymentNumber}`}
              inputMode="numeric"
              value={paymentDraft.amount}
              onChange={(event) =>
                setPaymentDraft((current) => ({
                  ...current,
                  amount: formatRupiah(event.target.value),
                }))
              }
            />
          </label>
          <label>
            <span>Tanggal</span>
            <input
              aria-label={`Tanggal pembayaran ${paymentNumber}`}
              type="date"
              value={paymentDraft.date}
              onChange={(event) =>
                setPaymentDraft((current) => ({
                  ...current,
                  date: event.target.value,
                }))
              }
            />
          </label>
          <div className="sourcing-inline-payment-actions">
            <button
              className="inline-save-button"
              type="button"
              onClick={() =>
                finishPayment(
                  item,
                  paymentNumber,
                  asMoney(paymentDraft.amount),
                  paymentDraft.date,
                )
              }
            >
              Simpan
            </button>
            <button
              className="inline-cancel-button"
              type="button"
              onClick={() => setEditingPayment(null)}
            >
              Batal
            </button>
            {amount > 0 && (
              <button
                className="inline-clear-button"
                type="button"
                onClick={() => finishPayment(item, paymentNumber, 0, "")}
              >
                Kosongkan
              </button>
            )}
          </div>
        </div>
      );
    }
    if (amount <= 0) {
      return (
        <button
          className="payment-add-button"
          type="button"
          onClick={() => beginPayment(item, paymentNumber)}
        >
          + Bayar
        </button>
      );
    }
    return (
      <div className="sourcing-payment-display">
        <strong>{money(amount)}</strong>
        <small>{date || "Tanggal belum dicatat"}</small>
        <button
          className="payment-edit-link"
          type="button"
          onClick={() => beginPayment(item, paymentNumber)}
        >
          Edit
        </button>
      </div>
    );
  };
  return (
    <div className="workspace-page sourcing-workspace">
      <WorkspaceHeader
        eyebrow="Lapak / Pengadaan &amp; Bengkelan"
        title="Pengadaan &amp; Bengkelan"
        description="Catat pengadaan mandiri dengan jumlah dan tiga tahap pembayaran."
        actions={
          <>
            <button
              className="secondary-outline-button"
              type="button"
              onClick={onExport}
            >
              <Download size={15} /> Export
            </button>
            <button className="primary-button" type="button" onClick={onAdd}>
              <Plus size={16} /> Tambah pengadaan
            </button>
          </>
        }
      />
      <div className="lapak-period-toolbar">
        <LapakPeriodControl
          period={period}
          anchor={anchor}
          onPeriod={setPeriod}
          onAnchor={setAnchor}
          variant="bar"
        />
      </div>
      <div className="resource-stats">
        <div className="resource-stat">
          <span>Total pengadaan</span>
          <strong>{money(total)}</strong>
          <small>
            {rows.length} catatan {range ? "pada periode ini" : "tercatat"}
          </small>
        </div>
        <div className="resource-stat">
          <span>Total pembayaran</span>
          <strong>{money(paid)}</strong>
          <small>tahap 1–3</small>
        </div>
        <div className="resource-stat">
          <span>Sisa pembayaran</span>
          <strong>{money(outstanding)}</strong>
          <small>belum dibayar</small>
        </div>
      </div>
      <section className="panel resource-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Data mandiri</p>
            <h2>Daftar pengadaan</h2>
          </div>
          <span className="resource-count">
            {rows.length} data · {months.length} bulan
          </span>
        </div>
        {rows.length ? (
          months.map((month) => (
            <section
              className="lapak-month"
              key={month.key || "no-date"}
              aria-label={`Pengadaan ${month.label}`}
            >
              <div className="lapak-month-head">
                <div>
                  <h2>{month.label}</h2>
                  <small>{month.items.length} catatan pengadaan</small>
                </div>
                <div className="lapak-month-figures">
                  <span>
                    <small>Pengadaan</small>
                    <b>{money(month.total)}</b>
                  </span>
                  <span>
                    <small>Dibayar</small>
                    <b className="is-settled">{money(month.paid)}</b>
                  </span>
                  <span>
                    <small>Sisa</small>
                    <b
                      className={
                        month.outstanding > 0 ? "is-open" : "is-settled"
                      }
                    >
                      {money(month.outstanding)}
                    </b>
                  </span>
                </div>
              </div>
              <div className="table-wrap sourcing-table-wrap">
                <table
                  className="sourcing-record-table"
                  aria-label={`Daftar pengadaan dan bengkelan ${month.label}`}
                >
                  <thead>
                    <tr>
                      <th>Tanggal</th>
                      <th>Sumber</th>
                      <th>Nama</th>
                      <th>Jenis</th>
                      <th>Bobot</th>
                      <th>Harga / unit</th>
                      <th>Jumlah</th>
                      <th>Dibayar</th>
                      <th>Sisa</th>
                      <th>Catatan</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {month.days.map((day) => (
                      <Fragment key={day.key || "no-date"}>
                        <tr className="lapak-day-table-divider">
                          <td colSpan={11}>
                            <strong>{day.label}</strong>
                            <span>{day.items.length} catatan</span>
                          </td>
                        </tr>
                        {day.items.map((item) => {
                          const itemPaid =
                            item.payment1 + item.payment2 + item.payment3;
                          const itemOutstanding = item.total - itemPaid;
                          return (
                            <Fragment key={item.id}>
                              <tr>
                                <td className="date-cell" data-label="Tanggal">
                                  {item.date}
                                </td>
                                <td data-label="Sumber">
                                  <span className="sourcing-type-badge">
                                    {item.sourceType === "BENGKELAN"
                                      ? "Bengkelan"
                                      : "Supplier"}
                                  </span>
                                </td>
                                <td
                                  className="resource-primary-cell"
                                  data-label="Nama"
                                >
                                  {item.name}
                                </td>
                                <td data-label="Jenis">{item.type}</td>
                                <td className="nowrap" data-label="Bobot">
                                  {item.weight.toLocaleString("id-ID")}{" "}
                                  {item.unit}
                                </td>
                                <td
                                  className="amount-cell"
                                  data-label="Harga / unit"
                                >
                                  {money(item.price)}
                                </td>
                                <td className="amount-cell" data-label="Jumlah">
                                  <strong>{money(item.total)}</strong>
                                </td>
                                <td className="amount-cell" data-label="Dibayar">
                                  <button
                                    className="sourcing-paid-toggle"
                                    type="button"
                                    aria-expanded={expandedSourcing === item.id}
                                    onClick={() =>
                                      setExpandedSourcing(
                                        expandedSourcing === item.id
                                          ? null
                                          : item.id,
                                      )
                                    }
                                  >
                                    <strong>{money(itemPaid)}</strong>
                                    <small>
                                      {itemPaid > 0
                                        ? `${[item.payment1, item.payment2, item.payment3].filter((value) => value > 0).length} dari 3 tahap`
                                        : "Belum dibayar"}
                                    </small>
                                    <ChevronDown
                                      size={14}
                                      className={
                                        expandedSourcing === item.id
                                          ? "is-flipped"
                                          : ""
                                      }
                                    />
                                  </button>
                                </td>
                                <td
                                  className={`amount-cell ${itemOutstanding > 0 ? "sourcing-outstanding" : "sourcing-paid"}`}
                                  data-label="Sisa"
                                >
                                  {money(itemOutstanding)}
                                </td>
                                <td className="cell-wrap" data-label="Catatan">
                                  {item.note || "—"}
                                </td>
                                <td className="row-actions">
                                  <button
                                    className="sourcing-action-button sourcing-edit-button"
                                    type="button"
                                    aria-label={`Edit pengadaan ${item.name}`}
                                    onClick={() =>
                                      onEdit("Sourcing & Bengkelan", item.id)
                                    }
                                  >
                                    <Edit2 size={15} /> <span>Edit</span>
                                  </button>
                                  <button
                                    className="sourcing-action-button sourcing-delete-button"
                                    type="button"
                                    aria-label={`Hapus pengadaan ${item.name}`}
                                    onClick={() =>
                                      onDelete("Sourcing & Bengkelan", item.id)
                                    }
                                  >
                                    <Trash2 size={15} /> <span>Hapus</span>
                                  </button>
                                </td>
                              </tr>
                              {expandedSourcing === item.id && (
                                <tr className="sourcing-detail-row">
                                  <td colSpan={11}>
                                    <div className="sourcing-payment-slots">
                                      {([1, 2, 3] as const).map((paymentNumber) => (
                                        <div
                                          className="sourcing-payment-slot"
                                          key={paymentNumber}
                                        >
                                          <span>Pembayaran {paymentNumber} (Rp)</span>
                                          {renderPaymentCell(item, paymentNumber)}
                                        </div>
                                      ))}
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </Fragment>
                          );
                        })}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))
        ) : (
          <div className="empty-state">
            Belum ada data pengadaan. Gunakan tombol tambah untuk mencatat baris
            pertama.
          </div>
        )}
      </section>
    </div>
  );
}

function LapakSummaryCards({
  page,
  state,
  range,
}: {
  page: string;
  state: BusinessState;
  range: DateRange | null;
}) {
  if (page === "Dana Plastik") {
    const { income, expense, balance } = danaPlastikTotals(
      state.danaPlastik.filter((entry) => inRange(entry.date, range)),
    );
    return (
      <SummaryStats
        className="lapak-summary-stats"
        stats={[
          { label: "Total pemasukan", value: money(income) },
          { label: "Total pengeluaran", value: money(expense) },
          { label: range ? "Selisih periode" : "Saldo Dana Plastik", value: money(balance) },
        ]}
      />
    );
  }
  const cards =
    page === "Commission"
      ? (() => {
          const commissions = state.commissions.filter((item) =>
            inRange(item.date, range),
          );
          const total = commissions.reduce((sum, item) => sum + item.amount, 0);
          const partners = new Set(
            commissions.map((item) => item.partner.trim()).filter(Boolean),
          ).size;
          return [
            {
              label: "Total komisi",
              value: money(total),
              detail: range
                ? `${commissions.length} catatan pada periode ini`
                : `${commissions.length} catatan tercatat`,
            },
            {
              label: "Partner penerima",
              value: partners.toLocaleString("id-ID"),
              detail: "partner unik pada data komisi",
            },
            {
              label: "Rata-rata komisi",
              value: money(commissions.length ? total / commissions.length : 0),
              detail: "nilai rata-rata per catatan",
            },
          ];
        })()
      : page === "Expenses"
        ? (() => {
            const expenses = state.lapakExpenses.filter((item) =>
              inRange(item.date, range),
            );
            const total = expenses.reduce((sum, item) => sum + item.amount, 0);
            const batches = new Set(expenses.map((item) => item.batchId)).size;
            return [
              {
                label: "Total pengeluaran",
                value: money(total),
                detail: range
                  ? `${expenses.length} catatan pada periode ini`
                  : `${expenses.length} catatan tercatat`,
              },
              {
                label: "Batch terdampak",
                value: batches.toLocaleString("id-ID"),
                detail: "batch dengan biaya tercatat",
              },
              {
                label: "Rata-rata biaya",
                value: money(expenses.length ? total / expenses.length : 0),
                detail: "nilai rata-rata per catatan",
              },
            ];
          })()
        : null;

  if (!cards) return null;

  return (
    <div
      className="resource-stats lapak-summary-stats"
      aria-label="Ringkasan data"
    >
      {cards.map((card) => (
        <div className="resource-stat" key={card.label}>
          <span>{card.label}</span>
          <strong>{card.value}</strong>
          <small>{card.detail}</small>
        </div>
      ))}
    </div>
  );
}

function GroupedLapakPage({
  page,
  state,
  onAdd,
  onEdit,
  onDelete,
  initialPeriod,
}: {
  page: string;
  state: BusinessState;
  onAdd: () => void;
  onEdit: (page: string, id: string) => void;
  onDelete: (page: string, id: string) => void;
  initialPeriod?: LapakPeriod;
}) {
  const isDanaPlastik = page === "Dana Plastik";
  const [period, setPeriod] = useState<LapakPeriod>(
    initialPeriod ?? (isDanaPlastik ? "Semua" : "Harian"),
  );
  const [anchor, setAnchor] = useState(today());
  const range = useMemo(() => periodRange(period, anchor), [period, anchor]);
  const batchNumber = (batchId: string) =>
    state.batches.find((batch) => batch.id === batchId)?.batchNumber ?? "";
  const entries =
    page === "Commission"
      ? state.commissions.map((item) => ({
          id: item.id,
          date: item.date,
          title: item.partner,
          detail: item.note || "Komisi Lapak",
          batch: batchNumber(item.batchId),
          amount: item.amount,
        }))
      : page === "Expenses"
        ? state.lapakExpenses.map((item) => ({
            id: item.id,
            date: item.date,
            title: item.expenseName,
            detail: item.notes || "Pengeluaran Lapak",
            batch: batchNumber(item.batchId),
            amount: item.amount,
          }))
        : isDanaPlastik
          ? state.danaPlastik.map((item) => ({
              id: item.id,
              date: item.date,
              title: DANA_PLASTIK_LABELS[item.kind],
              detail: item.note,
              batch: "",
              amount: danaPlastikMovement(item),
            }))
          : [];
  // Harian/mingguan/bulanan narrow the list; "Semua" keeps the whole book grouped by month.
  const visible = entries.filter((item) => inRange(item.date, range));
  // Month is the outer group; batch stays as metadata where applicable.
  const groups = groupByMonth(
    visible,
    (item) => item.date,
    (item) => item.amount,
  ).map((month) => ({
    ...month,
    days: groupByDay(
      month.items,
      (item) => item.date,
      (item) => item.amount,
    ),
    items: [...month.items].sort((a, b) => b.date.localeCompare(a.date)),
  }));
  const labels: Record<
    string,
    { title: string; description: string; action: string }
  > = {
    Expenses: {
      title: "Pengeluaran Lapak",
      description: "Semua pengeluaran Lapak dikelompokkan per bulan.",
      action: "Tambah pengeluaran",
    },
    Commission: {
      title: "Komisi Lapak",
      description: "Semua komisi dikelompokkan per bulan.",
      action: "Tambah komisi",
    },
    "Dana Plastik": pageMeta["Dana Plastik"],
    "B2C Sales": {
      title: "Rekap Buku Tagihan",
      description:
        "Buku tagihan per customer: kredit penjualan, debit pembayaran, dan restan.",
      action: "Tambah tagihan",
    },
  };
  const meta = labels[page];
  return (
    <div className="workspace-page">
      <WorkspaceHeader
        eyebrow={`Lapak / ${meta.title}`}
        title={meta.title}
        description={meta.description}
        actions={
          <button className="primary-button" type="button" onClick={onAdd}>
            <Plus size={16} /> {meta.action}
          </button>
        }
      />
      <div className="lapak-period-toolbar">
        <LapakPeriodControl
          period={period}
          anchor={anchor}
          onPeriod={setPeriod}
          onAnchor={setAnchor}
          variant="bar"
        />
      </div>
      <LapakSummaryCards page={page} state={state} range={range} />
      {groups.length ? (
        <div className="lapak-group-list">
          {groups.map((group) => (
            <section
              className="panel lapak-batch-group"
              key={group.key || "no-date"}
            >
              <div className="lapak-month-head">
                <div>
                  <h2>{group.label}</h2>
                  <small>{group.items.length} transaksi</small>
                </div>
                <div className="lapak-month-figures">
                  <span>
                    <small>{isDanaPlastik ? "Selisih" : "Subtotal"}</small>
                    <b>{money(group.total)}</b>
                  </span>
                </div>
              </div>
              <Table
                columns={[isDanaPlastik ? "Tanggal" : "Batch", "Keterangan", "Jumlah", "Aksi"]}
                empty="Belum ada data."
                count={group.items.length}
                className="lapak-record-table"
              >
                {group.days.flatMap((day) => [
                  <tr className="lapak-day-table-divider" key={`day-${day.key}`}>
                    <td colSpan={4}>
                      <strong>{day.label}</strong>
                      <span>
                        {day.items.length} transaksi · {money(day.total)}
                      </span>
                    </td>
                  </tr>,
                  ...day.items.map((item) => (
                    <tr key={item.id}>
                      {isDanaPlastik ? (
                        <Cell label="Tanggal">{day.label}</Cell>
                      ) : (
                        <Cell label="Batch">{item.batch || "—"}</Cell>
                      )}
                      <Cell label="Keterangan">
                        <strong>{item.title}</strong>
                        <small>{item.detail || "—"}</small>
                      </Cell>
                      <Cell label="Jumlah" className="lapak-table-amount">
                        {money(item.amount)}
                      </Cell>
                      <Cell label="Aksi" className="lapak-row-actions">
                        <button
                          className="icon-button"
                          type="button"
                          aria-label="Edit data"
                          onClick={() => onEdit(page, item.id)}
                        >
                          <Edit2 size={15} />
                        </button>
                        <button
                          className="icon-button danger-button"
                          type="button"
                          aria-label="Hapus data"
                          onClick={() => onDelete(page, item.id)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </Cell>
                    </tr>
                  )),
                ])}
              </Table>
            </section>
          ))}
        </div>
      ) : (
        <section className="panel">
          <div className="empty-state">
            Belum ada data {meta.title.toLowerCase()}. Gunakan tombol tambah
            untuk mencatat transaksi.
          </div>
        </section>
      )}
    </div>
  );
}

export default function WorkspacePage({
  module,
  page,
  business,
  accountUsers,
  commands,
  onNotify,
  onNavigate,
  initialFormOpen = false,
  initialFormPage,
  initialCreateBatch = false,
  initialInvoiceId,
  initialBatchId,
  initialPeriod,
}: WorkspacePageProps) {
  const effectivePage = resolveWorkspacePage(module, page);
  const [formOpen, setFormOpen] = useState(initialFormOpen);
  const [formPage, setFormPage] = useState(initialFormPage ?? effectivePage);
  const [formBatchId, setFormBatchId] = useState<string | undefined>(
    initialBatchId,
  );
  // Detail navigation is controlled by the URL in the app. Keep a local
  // fallback only for isolated renders that do not provide onNavigate.
  const [uncontrolledBatchId, setUncontrolledBatchId] = useState<
    string | undefined
  >();
  const activeBatchId = initialBatchId ?? uncontrolledBatchId;
  const [editingBatchId, setEditingBatchId] = useState<string | null>(null);
  const [editRecord, setEditRecord] = useState<EditRecord | undefined>();
  const [createBatchMode, setCreateBatchMode] = useState(initialCreateBatch);
  const [search, setSearch] = useState("");
  const meta = pageMeta[effectivePage] ?? {
    title: effectivePage,
    description: "Kelola data workspace aktif.",
    action: "Tambah data",
  };
  const workspaceLabel =
    module === "lapak"
      ? "Lapak"
      : module === "resto"
        ? "Resto & Online"
        : "Overview";
  const table = useMemo(() => {
    const rows = getRows(effectivePage, business);
    if (!search.trim()) return rows;
    return {
      ...rows,
      rows: rows.rows.filter((row) =>
        row.join(" ").toLowerCase().includes(search.toLowerCase()),
      ),
    };
  }, [business, effectivePage, search]);
  const exportTable = () => {
    const csv = [table.columns, ...table.rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","),
      )
      .join("\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    link.download = `${effectivePage.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-")}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
    onNotify(`${table.rows.length} data berhasil diexport`);
  };
  const openForm = (targetPage: string, batchId?: string) => {
    if (targetPage === "Batches") {
      setCreateBatchMode(true);
      return;
    }
    setFormPage(resolveWorkspacePage(module, targetPage));
    setFormBatchId(batchId ?? activeBatchId);
    setEditRecord(undefined);
    setFormOpen(true);
  };
  const deleteLapakRecord = (targetPage: string, id: string) => {
    if (!window.confirm("Hapus data ini? Tindakan ini tidak bisa dibatalkan."))
      return;
    const result =
      targetPage === "Commission"
        ? commands.deleteCommission(id)
        : targetPage === "Expenses"
          ? commands.deleteLapakExpense(id)
          : targetPage === "B2C Sales"
            ? commands.deleteLapakSale(id)
            : targetPage === "Dana Plastik"
              ? commands.deleteDanaPlastik(id)
              : commands.deleteSourcing(id);
    onNotify(result.message, result.ok ? "success" : "error");
  };
  const editLapakRecord = (targetPage: string, id: string) => {
    setFormPage(targetPage);
    setFormBatchId(undefined);
    setEditRecord({ page: targetPage, id });
    setFormOpen(true);
  };
  const createAndAdd = (
    targetPage: string,
    input: { startDate: string; notes: string },
  ) => {
    const result = commands.createBatch(input);
    onNotify(result.message, result.ok ? "success" : "error");
    if (result.ok && result.id) {
      setCreateBatchMode(false);
      setFormPage(targetPage);
      setFormBatchId(result.id);
      setFormOpen(true);
      if (onNavigate) {
        onNavigate("lapak", "Batch", true, undefined, result.id, targetPage);
      } else {
        setUncontrolledBatchId(result.id);
      }
    }
  };
  const restoProps = { state: business, commands, onNotify, initialFormOpen };
  if (module === "resto") {
    if (effectivePage === "Stock, Price & Cost")
      return <StockPage {...restoProps} />;
    if (effectivePage === "Suppliers") return <SuppliersPage {...restoProps} />;
    if (effectivePage === "Restaurants")
      return <RestaurantsPage {...restoProps} />;
    if (effectivePage === "Payables") return <PayablesPage {...restoProps} />;
    if (effectivePage === "Operating Expenses")
      return <ExpensesPage {...restoProps} />;
    if (effectivePage === "Pengaturan Resto")
      return (
        <RestoSettingsPage
          business={business}
          accountUsers={accountUsers}
          commands={commands}
          onNotify={onNotify}
        />
      );
    if (effectivePage === "Laporan Resto" || effectivePage === "Reports")
      return (
        <RestoReportsPage
          business={business}
          onNotify={onNotify}
          onNavigate={onNavigate ?? (() => {})}
        />
      );
  }
  if (effectivePage === "Invoices" || effectivePage === "Payments")
    return (
      <InvoiceWorkspace
        business={business}
        commands={commands}
        onNotify={onNotify}
        onNavigate={onNavigate}
        page={effectivePage}
        initialFormOpen={initialFormOpen}
        initialInvoiceId={initialInvoiceId}
      />
    );
  if (
    effectivePage === "Batches" &&
    createBatchMode &&
    !activeBatchId &&
    !editingBatchId
  )
    return (
      <BatchCreateWorkspace
        commands={commands}
        onNotify={onNotify}
        onCancel={() => setCreateBatchMode(false)}
        onCreated={(batchId) => {
          setCreateBatchMode(false);
          if (onNavigate) {
            onNavigate("lapak", "Batch", false, undefined, batchId);
          } else {
            setUncontrolledBatchId(batchId);
          }
        }}
        onCreateAndAdd={createAndAdd}
      />
    );
  if (effectivePage === "Batches" && editingBatchId)
    return (
      <BatchCreateWorkspace
        commands={commands}
        onNotify={onNotify}
        initialBatch={business.batches.find(
          (batch) => batch.id === editingBatchId,
        )}
        onCancel={() => setEditingBatchId(null)}
        onUpdated={() => setEditingBatchId(null)}
      />
    );
  if (module === "lapak" && effectivePage === "Sourcing & Bengkelan")
    return (
      <>
        <SourcingWorkspacePage
          state={business}
          initialPeriod={initialPeriod}
          onAdd={() => openForm(effectivePage)}
          onExport={exportTable}
          onEdit={editLapakRecord}
          onDelete={deleteLapakRecord}
          onPayment={(id, paymentNumber, input) =>
            commands.updateSourcingPayment(id, paymentNumber, input)
          }
          onNotify={onNotify}
        />
        {formOpen && (
          <ModalForm
            page={formPage}
            editRecord={editRecord}
            state={business}
            commands={commands}
            onClose={() => {
              setFormOpen(false);
              setEditRecord(undefined);
            }}
            onNotify={onNotify}
          />
        )}
      </>
    );
  if (module === "lapak" && effectivePage === "B2C Sales")
    return (
      <TagihanWorkspace
        business={business}
        commands={commands}
        onNotify={onNotify}
        initialFormOpen={initialFormOpen}
        initialPeriod={initialPeriod}
      />
    );
  if (module === "lapak" && ["Expenses", "Commission", "Dana Plastik"].includes(effectivePage))
    return (
      <>
        <GroupedLapakPage
          page={effectivePage}
          state={business}
          initialPeriod={initialPeriod}
          onAdd={() => openForm(effectivePage)}
          onEdit={editLapakRecord}
          onDelete={deleteLapakRecord}
        />
        {formOpen && (
          <ModalForm
            page={formPage}
            editRecord={editRecord}
            initialBatchId={formBatchId}
            state={business}
            commands={commands}
            onClose={() => {
              setFormOpen(false);
              setEditRecord(undefined);
            }}
            onNotify={onNotify}
          />
        )}
      </>
    );
  if (effectivePage === "Batches" && activeBatchId)
    return (
      <div className="workspace-page">
        <BatchDetail
          batchId={activeBatchId}
          state={business}
          onBack={() => {
            if (onNavigate) {
              onNavigate("lapak", "Batch");
            } else {
              setUncontrolledBatchId(undefined);
            }
          }}
          onAdd={(targetPage) => openForm(targetPage, activeBatchId)}
          onEdit={editLapakRecord}
          onDelete={deleteLapakRecord}
        />
        {formOpen && (
          <ModalForm
            page={formPage}
            editRecord={editRecord}
            initialBatchId={formBatchId}
            state={business}
            commands={commands}
            onClose={() => {
              setFormOpen(false);
              setEditRecord(undefined);
            }}
            onNotify={onNotify}
          />
        )}
      </div>
    );
  if (effectivePage === "Batches")
    return (
      <BatchListPage
        state={business}
        initialPeriod={initialPeriod}
        onCreate={() => setCreateBatchMode(true)}
        onOpen={(id) =>
          onNavigate
            ? onNavigate("lapak", "Batch", false, undefined, id)
            : setUncontrolledBatchId(id)
        }
        onEdit={(id) => setEditingBatchId(id)}
        onDelete={(id) => {
          if (!window.confirm("Hapus batch beserta seluruh transaksinya?"))
            return;
          const result = commands.deleteBatch(id);
          onNotify(result.message, result.ok ? "success" : "error");
        }}
      />
    );
  const stats =
    effectivePage === "Batches"
      ? [
          {
            label: "Batch aktif",
            value: business.batches.length.toString(),
            change: "bisa menerima transaksi",
            direction: "neutral" as const,
          },
          {
            label: "Komisi",
            value: money(
              business.commissions.reduce((sum, item) => sum + item.amount, 0),
            ),
            change: "income Lapak",
            direction: "up" as const,
          },
          {
            label: "Biaya Lapak",
            value: money(
              business.lapakExpenses.reduce(
                (sum, item) => sum + item.amount,
                0,
              ),
            ),
            change: "periode berjalan",
            direction: "neutral" as const,
          },
        ]
      : effectivePage === "Stock, Price & Cost"
        ? [
            {
               label: "Total SKU berstok",
               value: business.products.filter((item) => item.status === "ACTIVE" && item.trackStock !== false).length.toString(),
              change: `${business.products.filter((item) => item.trackStock !== false && item.stockBalance <= item.minimumStock).length} menipis`,
              direction: "neutral" as const,
            },
            {
              label: "Nilai inventory",
              value: money(
                business.products.reduce(
                  (sum, item) => sum + (item.trackStock === false ? 0 : item.stockBalance * item.averageHpp),
                  0,
                ),
              ),
              change: "moving average HPP",
              direction: "up" as const,
            },
            {
              label: "Penerimaan",
              value: business.receipts.length.toString(),
              change: "receipt tersimpan",
              direction: "up" as const,
            },
          ]
        : effectivePage === "Payables"
          ? [
              {
                label: "Utang terverifikasi",
                value: money(
                  business.receipts.reduce(
                    (sum, receipt) => sum + (receiptOutstanding(receipt) ?? 0),
                    0,
                  ),
                ),
                change: "hanya penerimaan dengan data pembayaran",
                direction: "neutral" as const,
              },
              {
                label: "Belum lunas",
                value: business.receipts
                  .filter((receipt) => (receiptOutstanding(receipt) ?? 0) > 0)
                  .length.toString(),
                change: "penerimaan stok Resto",
                direction: "neutral" as const,
              },
              {
                label: "Perlu verifikasi",
                value: business.receipts
                  .filter((receipt) => receiptOutstanding(receipt) === null)
                  .length.toString(),
                change: "pembayaran data lama belum diketahui",
                direction: "neutral" as const,
              },
            ]
          : [
              {
                label: "Total data",
                value: table.rows.length.toString(),
                change: "tersimpan lokal",
                direction: "neutral" as const,
              },
              {
                label: "Module",
                value: workspaceLabel,
                change: "data terpisah",
                direction: "up" as const,
              },
              {
                label: "Storage",
                value: "Local",
                change: "browser aktif",
                direction: "neutral" as const,
              },
            ];

  return (
    <div className="workspace-page" data-page-key={effectivePage}>
      <WorkspaceHeader
        eyebrow={`${workspaceLabel} / ${page}`}
        title={meta.title}
        description={meta.description}
        actions={
          <>
            <button
              className="secondary-outline-button"
              type="button"
              onClick={exportTable}
            >
              <Download size={15} /> Export
            </button>
            {![
              "Laporan",
              "Laporan Lapak",
              "Laporan Resto",
              "Reports",
              "Settings",
            ].includes(effectivePage) && (
              <button
                className="primary-button"
                type="button"
                onClick={() =>
                  openForm(
                    effectivePage === "Payables"
                      ? "Stock, Price & Cost"
                      : effectivePage,
                  )
                }
              >
                <Plus size={16} /> {meta.action}
              </button>
            )}
          </>
        }
      />
      <div className="resource-stats">
        {stats.map((stat) => (
          <div className="resource-stat" key={stat.label}>
            <span>{stat.label}</span>
            <strong>{stat.value}</strong>
            <small
              className={
                stat.direction === "up" ? "positive-change" : "neutral-change"
              }
            >
              {stat.direction === "up" && <ArrowUpRight size={13} />}
              {stat.change}
            </small>
          </div>
        ))}
      </div>
      <section className="panel resource-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Data tersimpan</p>
            <h2>{meta.title}</h2>
          </div>
          <button
            className="filter-button"
            type="button"
            onClick={() =>
              onNotify("Gunakan pencarian untuk memfilter data lokal")
            }
          >
            <Filter size={15} /> Filter
          </button>
        </div>
        <div className="resource-toolbar">
          <label className="table-search">
            <Search size={16} />
            <input
              placeholder={`Cari ${meta.title.toLowerCase()}...`}
              aria-label={`Cari ${meta.title}`}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <span className="resource-count">
            {table.rows.length} data tampil
          </span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {table.columns.map((column) => (
                  <th key={column}>{column}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, rowIndex) => (
                <tr
                  className={effectivePage === "Batches" ? "clickable-row" : ""}
                  key={`${row[0]}-${rowIndex}`}
                  onClick={() => {
                    if (effectivePage !== "Batches") return;
                    const batchId = String(row[row.length - 1]);
                    if (onNavigate) {
                      onNavigate("lapak", "Batch", false, undefined, batchId);
                    } else {
                      setUncontrolledBatchId(batchId);
                    }
                  }}
                >
                  {row.map((cell, index) => (
                    <td
                      key={`${row[0]}-${index}`}
                      className={index === 0 ? "resource-primary-cell" : ""}
                    >
                      {effectivePage === "Batches" &&
                      index === row.length - 1 ? (
                        <button
                          className="text-link"
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            const batchId = String(cell);
                            if (onNavigate) {
                              onNavigate(
                                "lapak",
                                "Batch",
                                false,
                                undefined,
                                batchId,
                              );
                            } else {
                              setUncontrolledBatchId(batchId);
                            }
                          }}
                        >
                          Lihat detail
                        </button>
                      ) : (
                        cell
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {table.rows.length === 0 && (
            <div className="empty-state">
              Belum ada data. Gunakan tombol di kanan atas untuk menambahkan.
            </div>
          )}
        </div>
      </section>
      {formOpen && (
        <ModalForm
          page={formPage}
          initialBatchId={formBatchId}
          state={business}
          commands={commands}
          onClose={() => setFormOpen(false)}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
