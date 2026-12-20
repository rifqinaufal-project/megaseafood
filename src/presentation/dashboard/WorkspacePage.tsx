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
  ArrowLeft,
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
  type DateRange,
} from "@/src/domain/lapak-periods";
import BatchListPage from "./BatchListPage";
import { Dialog, DialogClose, DialogTrigger } from "@/src/components/ui/dialog";
import LapakFormDialog from "./components/LapakFormDialog";
import LapakFilterPopover, { LapakFilterDateFields } from "./components/LapakFilterPopover";
import SummaryStats from "@/src/presentation/dashboard/components/SummaryStats";
import WorkspaceHeader from "@/src/presentation/dashboard/components/WorkspaceHeader";
import { Cell, Table } from "@/src/presentation/dashboard/resto-ui";
import InvoiceWorkspace from "@/src/presentation/dashboard/InvoiceWorkspace";
import OnlineOrdersWorkspace from "@/src/presentation/dashboard/OnlineOrdersWorkspace";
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
    skipUnsavedCheck?: boolean,
  ) => boolean | void;
  initialFormOpen?: boolean;
  initialFormPage?: string;
  initialCreateBatch?: boolean;
  initialInvoiceId?: string;
  initialBatchId?: string;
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
      "Analisis komisi, Buku Tagihan, pengadaan, biaya, dan profit Lapak.",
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
        <span className="workspace-field-select">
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
          <ChevronDown size={14} aria-hidden="true" />
        </span>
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
  useLapakDialog = false,
}: {
  page: string;
  state: BusinessState;
  commands: BusinessCommands;
  onClose: () => void;
  onNotify: Notify;
  initialBatchId?: string;
  editRecord?: EditRecord;
  useLapakDialog?: boolean;
}) {
  const [formError, setFormError] = useState("");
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
        const message = `Item ${invalidIndex + 1}: ${validateItem(items[invalidIndex])}`;
        if (useLapakDialog) setFormError(message);
        else onNotify(message, "error");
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
      if (useLapakDialog && !saved.ok) setFormError(saved.message);
      else onNotify(saved.message, saved.ok ? "success" : "error");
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
        salesChannel: String(module) === "online" ? "ONLINE" : "RESTAURANT",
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
        salesChannel: String(module) === "online" ? "ONLINE" : "RESTAURANT",
      });
    if (page === "Operating Expenses")
      result = commands.addOperatingExpense({
        date: form.date || today(),
        category: form.category || "",
        description: form.description || "",
        amount: asMoney(form.amount || ""),
        salesChannel: String(module) === "online" ? "ONLINE" : "RESTAURANT",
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
      {(!useLapakDialog || items.length > 1) && <div className="form-item-heading">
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
      </div>}
      {page === "Sourcing & Bengkelan" ? (
        renderSourcingFields(item, index)
      ) : (
        <div className="form-grid">
          {page !== "B2C Sales" && !isDanaPlastik && (
            <Field
              name="batchId"
              label={useLapakDialog ? "Batch" : undefined}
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
                label={useLapakDialog ? "Nama partner" : undefined}
                suggestions={recentSuggestions(
                  state.commissions.map((entry) => entry.partner),
                )}
                value={item.partner || ""}
                onChange={(value) => setItem(index, "partner", value)}
                placeholder="Nama supplier atau pedagang"
              />
              <Field
                name="amount"
                label={useLapakDialog ? "Nominal" : undefined}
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
                label={useLapakDialog ? "Nama pengeluaran" : undefined}
                suggestions={recentSuggestions(
                  state.lapakExpenses.map((entry) => entry.expenseName),
                )}
                value={item.expenseName || ""}
                onChange={(value) => setItem(index, "expenseName", value)}
                placeholder="Es, plastik, transportasi..."
              />
              <Field
                name="amount"
                label={useLapakDialog ? "Nominal" : undefined}
                type="number"
                value={item.amount || ""}
                onChange={(value) => setItem(index, "amount", value)}
                placeholder="0"
              />
              <Field
                name="notes"
                label={useLapakDialog ? "Catatan (opsional)" : undefined}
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

  const transactionForm = (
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
      {useLapakDialog && formError && <p className="batch-form-error" role="alert">{formError}</p>}
      <div className="modal-actions">
        <button
          className="secondary-outline-button"
          type="button"
          onClick={onClose}
        >
          Batal
        </button>
        <button className="primary-button" type="submit">
          {!useLapakDialog && <Plus size={16} />}
          {editRecord
            ? "Simpan perubahan"
            : isMultiItem
              ? useLapakDialog && items.length === 1 ? "Simpan" : `Simpan ${items.length} item`
              : "Simpan"}
        </button>
      </div>
    </form>
  );
  if (useLapakDialog) {
    const subject = page === "Commission" ? "komisi" : page === "Expenses" ? "pengeluaran" : isDanaPlastik ? "transaksi Dana Plastik" : "pengadaan";
    const title = `${editRecord ? "Edit" : "Tambah"} ${subject}`;
    return (
      <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
        <LapakFormDialog title={title} className={page === "Sourcing & Bengkelan" ? "sm:max-w-3xl" : "sm:max-w-xl"}>
          {transactionForm}
        </LapakFormDialog>
      </Dialog>
    );
  }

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
        {transactionForm}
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

function BatchBackButton({ onClick }: { onClick: () => void }) {
  return (
    <button className="batch-back print:hidden" type="button" onClick={onClick}>
      <ArrowLeft size={16} aria-hidden="true" /> Batch
    </button>
  );
}

function BatchCreateWorkspace({
  commands,
  onNotify,
  onCreated,
  onCreateAndAdd,
  onCancel,
}: {
  commands: BusinessCommands;
  onNotify: Notify;
  onCreated?: (batchId: string) => void;
  onCreateAndAdd?: (
    page: string,
    input: { startDate: string; notes: string },
  ) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<FormValue>({
    startDate: today(),
    notes: "",
  });
  const input = {
    startDate: form.startDate || today(),
    notes: form.notes || "",
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = commands.createBatch(input);
    onNotify(result.message, result.ok ? "success" : "error");
    if (!result.ok) return;
    if (result.id) onCreated?.(result.id);
  };
  const transactionActions = [
    ["Expenses", "Catat pengeluaran"],
    ["Commission", "Catat komisi"],
  ];
  return (
    <div className="workspace-page batch-create-workspace">
      <BatchBackButton onClick={onCancel} />
      <div className="workspace-page-head batch-create-head">
        <div>
          <p className="eyebrow">
            Lapak / Batch baru
          </p>
          <h1>Batch baru</h1>
          <p>
            Isi data batch, lalu langsung catat seluruh transaksi dari workspace ini.
          </p>
        </div>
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
          Simpan batch &amp; buka workspace
        </button>
      </div>
    </div>
  );
}

function BatchEditDialog({ batch, commands, onNotify }: {
  batch: BusinessState["batches"][number];
  commands: BusinessCommands;
  onNotify: Notify;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(batch.notes);
  const [date, setDate] = useState(batch.startDate);
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const result = commands.updateBatch(batch.id, {
      startDate: String(fields.get("date") ?? ""),
      notes: String(fields.get("name") ?? ""),
    });
    if (!result.ok) return setError(result.message);
    onNotify(result.message, "success");
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (next) {
        setName(batch.notes);
        setDate(batch.startDate);
        setError("");
      }
      setOpen(next);
    }}>
      <DialogTrigger render={<button className="secondary-outline-button print:hidden" type="button" />}>
        <Edit2 size={15} aria-hidden="true" /> Edit batch
      </DialogTrigger>
      <LapakFormDialog title="Edit batch" description="Ubah nama atau tanggal batch.">
        {open && <form className="batch-edit-form" onSubmit={submit} data-unsaved={name !== batch.notes || date !== batch.startDate}>
          <label className="form-field"><span>Nama batch</span><input name="name" defaultValue={batch.notes} onInput={(event) => setName(event.currentTarget.value)} /></label>
          <label className="form-field"><span>Tanggal batch</span><input name="date" type="date" required defaultValue={batch.startDate} onInput={(event) => setDate(event.currentTarget.value)} /></label>
          {error && <p className="batch-form-error" role="alert">{error}</p>}
          <div className="modal-actions">
            <DialogClose render={<button className="secondary-outline-button" type="button" />}>Batal</DialogClose>
            <button className="primary-button" type="submit">Simpan perubahan</button>
          </div>
        </form>}
      </LapakFormDialog>
    </Dialog>
  );
}

function BatchDetail({
  batchId,
  state,
  commands,
  onNotify,
  onBack,
  onAdd,
  onEdit,
  onDelete,
}: {
  batchId: string;
  state: BusinessState;
  commands: BusinessCommands;
  onNotify: Notify;
  onBack: () => void;
  onAdd: (page: string) => void;
  onEdit: (page: string, id: string) => void;
  onDelete: (page: string, id: string) => void;
}) {
  const batch = state.batches.find((item) => item.id === batchId);
  if (!batch)
    return (
      <div className="empty-state">
        <p>Batch tidak ditemukan.</p>
        <BatchBackButton onClick={onBack} />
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
      <BatchBackButton onClick={onBack} />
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
          <BatchEditDialog batch={batch} commands={commands} onNotify={onNotify} />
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
}: {
  state: BusinessState;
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
  const [paymentDialog, setPaymentDialog] = useState<{
    id: string;
    paymentNumber: 1 | 2 | 3 | null;
  } | null>(null);
  const [paymentError, setPaymentError] = useState("");
  const [paymentDraft, setPaymentDraft] = useState({ amount: "", date: "" });
  const [range, setRange] = useState<DateRange | null>(null);
  // Date filtering preserves the monthly grouping.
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
    setPaymentError("");
    setPaymentDialog({ id: item.id, paymentNumber });
    setPaymentDraft({
      amount: item[`payment${paymentNumber}`] > 0
        ? formatRupiah(String(item[`payment${paymentNumber}`]))
        : "",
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
    if (!result.ok) {
      setPaymentError(result.message);
      return;
    }
    onNotify(result.message, "success");
    setPaymentDialog({ id: item.id, paymentNumber: null });
  };
  const renderPaymentCell = (
    item: BusinessState["sourcings"][number],
    paymentNumber: 1 | 2 | 3,
  ) => {
    const amount = item[`payment${paymentNumber}`];
    const date = item[`payment${paymentNumber}Date`];
    const isEditing =
      paymentDialog?.id === item.id &&
      paymentDialog.paymentNumber === paymentNumber;
    if (isEditing) {
      return (
        <form
          className="sourcing-payment-editor"
          onSubmit={(event) => {
            event.preventDefault();
            const nominal = asMoney(paymentDraft.amount);
            if (nominal <= 0) {
              setPaymentError("Masukkan nominal lebih dari Rp 0.");
              return;
            }
            finishPayment(item, paymentNumber, nominal, paymentDraft.date);
          }}
        >
          <label className="form-field">
            <span>Nominal (Rp)</span>
            <input
              aria-label={`Nominal pembayaran ${paymentNumber}`}
              inputMode="numeric"
              autoFocus
              required
              value={paymentDraft.amount}
              onChange={(event) =>
                setPaymentDraft((current) => ({
                  ...current,
                  amount: formatRupiah(event.target.value),
                }))
              }
            />
          </label>
          <label className="form-field">
            <span>Tanggal</span>
            <input
              aria-label={`Tanggal pembayaran ${paymentNumber}`}
              type="date"
              required
              value={paymentDraft.date}
              onChange={(event) =>
                setPaymentDraft((current) => ({
                  ...current,
                  date: event.target.value,
                }))
              }
            />
          </label>
          {paymentError && <p className="batch-form-error" role="alert">{paymentError}</p>}
          <div className="sourcing-payment-form-actions">
            <button className="primary-button" type="submit">
              Simpan
            </button>
            <button
              className="secondary-outline-button"
              type="button"
              onClick={() => {
                setPaymentError("");
                setPaymentDialog({ id: item.id, paymentNumber: null });
              }}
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
        </form>
      );
    }
    if (amount <= 0) {
      if (item.total <= item.payment1 + item.payment2 + item.payment3)
        return <small className="sourcing-payment-empty">Tidak digunakan</small>;
      return (
        <button
          className="secondary-outline-button"
          type="button"
          onClick={() => beginPayment(item, paymentNumber)}
        >
          Catat tahap {paymentNumber}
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
          aria-label={`Edit pembayaran ${paymentNumber}`}
          onClick={() => beginPayment(item, paymentNumber)}
        >
          Edit
        </button>
      </div>
    );
  };
  const paymentModalItem = paymentDialog
    ? state.sourcings.find((item) => item.id === paymentDialog.id)
    : undefined;
  const closePaymentModal = () => {
    setPaymentDialog(null);
    setPaymentError("");
  };
  const modalPaid = paymentModalItem
    ? paymentModalItem.payment1 + paymentModalItem.payment2 + paymentModalItem.payment3
    : 0;
  const paymentModal = paymentModalItem ? (
    <Dialog open onOpenChange={(open) => { if (!open) closePaymentModal(); }}>
      <LapakFormDialog
        title={`Pembayaran · ${paymentModalItem.name}`}
        description={paymentModalItem.type}
        className="sourcing-payment-modal sm:max-w-xl"
      >
        <div className="sourcing-payment-modal-summary">
          <div><span>Total pengadaan</span><strong>{money(paymentModalItem.total)}</strong></div>
          <div><span>Sudah dibayar</span><strong>{money(modalPaid)}</strong></div>
          <div><span>Sisa</span><strong>{money(Math.max(0, paymentModalItem.total - modalPaid))}</strong></div>
        </div>
        <div className="sourcing-payment-modal-list">
          {([1, 2, 3] as const).map((paymentNumber) => (
            <section className={`sourcing-payment-modal-slot${paymentDialog?.paymentNumber === paymentNumber ? " is-active" : ""}`} key={paymentNumber}>
              <div className="sourcing-payment-modal-slot-head">
                <div><strong>Tahap {paymentNumber}</strong><small>{paymentNumber === 1 ? "Pembayaran awal" : "Pembayaran lanjutan"}</small></div>
                {paymentModalItem[`payment${paymentNumber}`] > 0 && <span className="sourcing-payment-status">Tercatat</span>}
              </div>
              {renderPaymentCell(paymentModalItem, paymentNumber)}
            </section>
          ))}
        </div>
      </LapakFormDialog>
    </Dialog>
  ) : null;

  return (
    <div className="workspace-page sourcing-workspace lapak-register sourcing-register">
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
      <div className="lapak-register-toolbar">
        <div><h2>Daftar pengadaan</h2><p>{rows.length} catatan · {months.length} bulan</p></div>
        <LapakFilterPopover label="Filter pengadaan" count={Number(Boolean(range))} onApply={(fields, { from, to }) => {
          if (Boolean(from) !== Boolean(to)) return "Isi kedua tanggal atau kosongkan keduanya.";
          setRange(from && to ? { from, to } : null);
        }} onReset={() => setRange(null)}>
          <LapakFilterDateFields from={range?.from} to={range?.to} />
        </LapakFilterPopover>
      </div>
      <section className="panel resource-panel lapak-register-list">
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
                          const nextSlot = ([1, 2, 3] as const).find((slot) => item[`payment${slot}`] <= 0);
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
                                <td className="amount-cell sourcing-payment-summary" data-label="Dibayar">
                                  <div className="sourcing-payment-display">
                                    <strong>{money(itemPaid)}</strong>
                                    <small>
                                      {itemOutstanding <= 0 ? "Lunas" : itemPaid === 0 ? "Belum dibayar" : "Dibayar sebagian"}
                                    </small>
                                  </div>
                                  <div className="sourcing-payment-controls">
                                    {itemOutstanding > 0 && nextSlot && (
                                      <button
                                        className="payment-add-button sourcing-payment-cta"
                                        type="button"
                                        aria-label={`Tambah pembayaran untuk ${item.name}`}
                                        aria-haspopup="dialog"
                                        onClick={() => beginPayment(item, nextSlot)}
                                      >
                                        <Plus size={14} aria-hidden="true" /> Tambah pembayaran
                                      </button>
                                    )}
                                    {itemOutstanding > 0 && !nextSlot && (
                                      <small className="sourcing-payment-empty">3 tahap terisi · ubah di rincian</small>
                                    )}
                                    {itemPaid > 0 && (
                                      <button
                                        className="sourcing-paid-toggle"
                                        type="button"
                                        aria-label={`Lihat rincian pembayaran untuk ${item.name}`}
                                        aria-haspopup="dialog"
                                        onClick={() => {
                                          setPaymentError("");
                                          setPaymentDialog({ id: item.id, paymentNumber: null });
                                        }}
                                      >
                                        Lihat rincian
                                      </button>
                                    )}
                                  </div>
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
      {paymentModal}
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
}: {
  page: string;
  state: BusinessState;
  onAdd: () => void;
  onEdit: (page: string, id: string) => void;
  onDelete: (page: string, id: string) => void;
}) {
  const isDanaPlastik = page === "Dana Plastik";
  const [range, setRange] = useState<DateRange | null>(null);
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
  // Date filtering preserves the monthly grouping.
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
      description: "Catat biaya operasional dan telusuri batch terkait.",
      action: "Tambah pengeluaran",
    },
    Commission: {
      title: "Komisi Lapak",
      description: "Pantau komisi dan catatan pembayaran per partner.",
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
    <div className="workspace-page lapak-register movement-register">
      <WorkspaceHeader
        eyebrow={`Lapak / ${meta.title}`}
        title={meta.title}
        description={meta.description}
        actions={
          <>
            <button className="primary-button" type="button" onClick={onAdd}>
              <Plus size={16} /> {meta.action}
            </button>
          </>
        }
      />
      <LapakSummaryCards page={page} state={state} range={range} />
      <div className="lapak-register-toolbar">
        <div><h2>{isDanaPlastik ? "Mutasi dana" : page === "Commission" ? "Riwayat komisi" : "Riwayat pengeluaran"}</h2><p>{visible.length} transaksi</p></div>
        <LapakFilterPopover label={`Filter ${meta.title}`} count={Number(Boolean(range))} onApply={(fields, { from, to }) => {
          if (Boolean(from) !== Boolean(to)) return "Isi kedua tanggal atau kosongkan keduanya.";
          setRange(from && to ? { from, to } : null);
        }} onReset={() => setRange(null)}>
          <LapakFilterDateFields from={range?.from} to={range?.to} />
        </LapakFilterPopover>
      </div>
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
        ? "Resto"
        : module === "online"
          ? "Online"
        : "Umum";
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
  const linkedInvoiceChannel = initialInvoiceId
    ? business.invoices.find((item) => item.id === initialInvoiceId)?.salesChannel
    : undefined;
  const salesChannel = module === "online" || linkedInvoiceChannel === "ONLINE"
    ? "ONLINE" as const
    : "RESTAURANT" as const;
  const restoProps = { state: business, commands, onNotify, initialFormOpen, channel: salesChannel };
  if (module === "resto" || module === "online") {
    if (effectivePage === "Stock, Price & Cost")
      return <StockPage {...restoProps} />;
    if (effectivePage === "Suppliers") return <SuppliersPage {...restoProps} />;
    if (module === "resto" && effectivePage === "Restaurants")
      return <RestaurantsPage {...restoProps} />;
    if (effectivePage === "Payables") return <PayablesPage {...restoProps} />;
    if (effectivePage === "Operating Expenses")
      return <ExpensesPage {...restoProps} />;
    if (module === "resto" && effectivePage === "Pengaturan Resto")
      return (
        <RestoSettingsPage
          business={business}
          accountUsers={accountUsers}
          commands={commands}
          onNotify={onNotify}
        />
      );
    if (effectivePage === "Laporan Resto" || effectivePage === "Laporan Online" || effectivePage === "Reports")
      return (
        <RestoReportsPage
          business={business}
          channel={salesChannel}
          onNotify={onNotify}
          onNavigate={onNavigate ?? (() => {})}
        />
      );
  }
  if (module === "online" && (effectivePage === "Invoices" || effectivePage === "Payments"))
    return (
      <OnlineOrdersWorkspace
        business={business}
        commands={commands}
        onNotify={onNotify}
        onNavigate={onNavigate}
        initialFormOpen={initialFormOpen}
        initialInvoiceId={initialInvoiceId}
      />
    );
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
        channel={salesChannel}
      />
    );
  if (
    effectivePage === "Batches" &&
    createBatchMode &&
    !activeBatchId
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
  if (module === "lapak" && effectivePage === "Sourcing & Bengkelan")
    return (
      <>
        <SourcingWorkspacePage
          state={business}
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
            useLapakDialog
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
      />
    );
  if (module === "lapak" && ["Expenses", "Commission", "Dana Plastik"].includes(effectivePage))
    return (
      <>
        <GroupedLapakPage
          page={effectivePage}
          state={business}
          onAdd={() => openForm(effectivePage)}
          onEdit={editLapakRecord}
          onDelete={deleteLapakRecord}
        />
        {formOpen && (
          <ModalForm
            useLapakDialog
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
          commands={commands}
          onNotify={onNotify}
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
            useLapakDialog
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
        onCreate={() => setCreateBatchMode(true)}
        onOpen={(id) =>
          onNavigate
            ? onNavigate("lapak", "Batch", false, undefined, id)
            : setUncontrolledBatchId(id)
        }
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
