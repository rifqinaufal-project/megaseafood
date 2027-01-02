import { BusinessPersistenceError, type BusinessUpdater } from "@/src/application/ports/business-store";
import { defaultCompanyProfile, defaultOwnerUser, seedBusinessState, ORDER_STATUSES, type BusinessState } from "@/src/domain/business-state";
import { DIRECT_COST_CATEGORIES, USER_ROLES } from "@/src/domain/settings";
import { isBusinessDate, retainDocumentSequences } from "@/src/domain/business-integrity";
import { validateDanaPlastikEntry } from "@/src/domain/dana-plastik";

export const BUSINESS_STORAGE_KEY = "sultan-seafood-business-v3";
type StorageAccess = Pick<Storage, "getItem" | "setItem">;
type StoreSnapshot = { state: BusinessState; storageError: string | null };

const fields = {
  batches: ["batchNumber", "startDate", "notes"],
  commissions: ["batchId", "date", "partner", "note"],
  sourcings: ["date", "sourceType", "name", "type", "unit", "payment1Date", "payment2Date", "payment3Date", "note"],
  lapakSales: ["date", "customerName", "kind", "note", "createdAt"],
  lapakExpenses: ["batchId", "date", "expenseName", "notes"],
  danaPlastik: [],
  productions: ["date", "name", "outputUnit", "notes", "createdAt"],
  productionRecipes: ["name", "notes", "createdAt"],
  products: ["sku", "name", "category", "size", "unit", "status"],
  suppliers: ["name", "contactName", "phone", "email", "address", "status", "salesChannel"],
  restaurants: ["name", "contactName", "phone", "email", "address", "notes", "status"],
  receipts: ["receiptNumber", "supplierId", "date", "supplierReference", "dueDate", "notes", "status", "salesChannel"],
  supplierPayments: ["receiptId", "date", "method", "reference"],
  stockMovements: ["date", "productId", "type", "reference", "notes"],
  customerPrices: ["restaurantId", "productId", "date"],
  invoices: ["invoiceNumber", "salesChannel", "customerName", "date", "dueDate", "status"],
  payments: ["invoiceId", "date", "method", "reference"],
  operatingExpenses: ["date", "category", "description"],
  devidenExpenses: ["date", "description"],
  notes: ["title", "content", "createdAt"],
  users: ["name", "email", "role", "status", "createdAt"],
  auditLogs: ["createdAt", "userName", "action", "entityName", "reference"],
} as const;
const companyFields = ["name", "address", "phone", "email", "website", "npwp", "bankName", "bankAccount", "bankHolder"] as const;
const amounts = {
  batches: [], commissions: ["amount"],
  sourcings: ["weight", "price", "total", "payment1", "payment2", "payment3"],
  lapakSales: ["amount"], lapakExpenses: ["amount"],
  danaPlastik: [],
  productions: ["outputQuantity", "materialCost", "totalCost", "outputUnitCost", "yieldRate"],
  productionRecipes: [],
  products: ["defaultSellingPrice", "manualCost", "averageHpp", "latestPurchaseCost", "stockBalance", "minimumStock"],
  suppliers: [], restaurants: ["paymentTermDays"],
  receipts: ["subtotal"],
  supplierPayments: ["amount"],
  stockMovements: ["quantity", "balanceAfter", "unitCost"],
  customerPrices: ["sellingPrice"],
  invoices: ["subtotal", "discount", "total", "paidAmount", "outstandingAmount"],
  payments: ["amount"], operatingExpenses: ["amount"], devidenExpenses: ["amount"], notes: [],
  users: [], auditLogs: [],
} as const;
// Dates that may legitimately be empty (e.g. no receipt due date).
const optionalDates = new Set(["receipts.dueDate", "sourcings.payment1Date", "sourcings.payment2Date", "sourcings.payment3Date"]);
// Movements store signed quantities and balances can be reconciled to zero.
const signedAmounts = new Set(["stockMovements.quantity"]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const signedAmountsWithCommission = new Set([...signedAmounts, "commissions.amount"]);

// Fills fields introduced after v3 so data saved by older builds stays readable.
// Entries (and lists) that are already current keep their identity, so unchanged data is never rewritten.
function migrateLegacyState(value: Record<string, unknown>): Record<string, unknown> {
  const migrated: Record<string, unknown> = { ...value };
  const migrate = (key: string, convert: (entry: Record<string, unknown>) => Record<string, unknown> | null) => {
    const entries = value[key];
    if (entries === undefined) { migrated[key] = []; return; }
    if (!Array.isArray(entries)) return;
    let changed = false;
    const next = entries.map((entry) => {
      if (!isRecord(entry)) return entry;
      const converted = convert(entry);
      if (!converted) return entry;
      changed = true;
      return converted;
    });
    if (changed) migrated[key] = next;
  };
  const missing = (entry: Record<string, unknown>, defaults: Record<string, unknown>) => {
    const gaps = Object.entries(defaults).filter(([field]) => entry[field] === undefined);
    return gaps.length ? { ...entry, ...Object.fromEntries(gaps) } : null;
  };
  migrate("products", (entry) => missing(entry, {
    size: "",
    trackStock: true,
    manualCost: 0,
    latestPurchaseCost: typeof entry.averageHpp === "number" ? entry.averageHpp : 0,
  }));
  // Rejoin products created by the temporary split catalog before removing its
  // container, so invoices saved during that experiment keep their product IDs.
  if (Array.isArray(value.restoProducts) && Array.isArray(migrated.products)) {
    const products = migrated.products.filter(isRecord);
    const productIdMap = new Map<string, string>();
    const matchProduct = (entry: Record<string, unknown>) => products.find((product) =>
      typeof product.name === "string"
      && typeof product.category === "string"
      && typeof product.size === "string"
      && product.name.toLowerCase() === String(entry.name ?? "").toLowerCase()
      && product.category.toLowerCase() === String(entry.category ?? "").toLowerCase()
      && product.size.toLowerCase() === String(entry.size ?? "").toLowerCase(),
    );
    const splitProducts = value.restoProducts.filter(isRecord).filter((entry) => {
      if (typeof entry.id !== "string") return false;
      const match = matchProduct(entry);
      if (match?.id && match.id !== entry.id) productIdMap.set(entry.id, String(match.id));
      return !match && !products.some((product) => product.id === entry.id);
    }).map((entry) => ({ ...entry, trackStock: false, averageHpp: 0, latestPurchaseCost: 0, stockBalance: 0, minimumStock: 0 }));
    migrated.products = [
      ...migrated.products,
      ...splitProducts,
    ];
    if (productIdMap.size && Array.isArray(migrated.invoices)) {
      migrated.invoices = migrated.invoices.map((invoice) => isRecord(invoice) && Array.isArray(invoice.items)
        ? {
          ...invoice,
          items: invoice.items.map((item) => isRecord(item) && typeof item.productId === "string"
            ? { ...item, productId: productIdMap.get(item.productId) ?? item.productId }
            : item),
        }
        : invoice);
    }
  }
  delete migrated.restoProducts;
  migrate("suppliers", (entry) => missing(entry, { email: "", address: "", salesChannel: "RESTAURANT" }));
  migrate("invoices", (entry) => {
    if (!Array.isArray(entry.items)) return null;
    let changed = false;
    const items = entry.items.map((rawItem) => {
      if (!isRecord(rawItem)) return rawItem;
      const hpp = typeof rawItem.hpp === "number" && Number.isFinite(rawItem.hpp)
        ? rawItem.hpp
        : typeof rawItem.hppTotal === "number" && typeof rawItem.stockQuantity === "number" && rawItem.stockQuantity > 0
          ? rawItem.hppTotal / rawItem.stockQuantity
          : 0;
      const hppTotal = typeof rawItem.hppTotal === "number" && Number.isFinite(rawItem.hppTotal) ? rawItem.hppTotal : hpp * (typeof rawItem.stockQuantity === "number" ? rawItem.stockQuantity : 0);
      const profit = typeof rawItem.profit === "number" && Number.isFinite(rawItem.profit) ? rawItem.profit : (typeof rawItem.subtotal === "number" ? rawItem.subtotal - hppTotal : 0);
      if (rawItem.hpp !== hpp || rawItem.hppTotal !== hppTotal || rawItem.profit !== profit) changed = true;
      return { ...rawItem, hpp, hppTotal, profit };
    });
    return changed ? { ...entry, items } : null;
  });
  migrate("restaurants", (entry) => missing(entry, { email: "", address: "", notes: "" }));
  migrate("receipts", (entry) => {
    if (Array.isArray(entry.items)) return missing(entry, { supplierReference: "", dueDate: "", notes: "", salesChannel: "RESTAURANT" });
    const { productId, manualWeight, digitalWeight, unitPurchasePrice, ...rest } = entry;
    const items = typeof productId === "string" ? [{ productId, manualQuantity: manualWeight, digitalQuantity: digitalWeight, unitCost: unitPurchasePrice }] : entry.items;
    return { ...rest, items, supplierReference: entry.supplierReference ?? "", dueDate: entry.dueDate ?? "", notes: entry.notes ?? "", salesChannel: entry.salesChannel ?? "RESTAURANT" };
  });
  const rawLapakSales = value.lapakSales;
  if (!Array.isArray(rawLapakSales)) {
    migrated.lapakSales = [];
  } else {
    const number = (candidate: unknown, fallback = 0) => typeof candidate === "number" && Number.isFinite(candidate) ? candidate : fallback;
    const text = (candidate: unknown, fallback = "") => typeof candidate === "string" ? candidate : fallback;
    const fallbackCreatedAt = typeof value.updatedAt === "string" ? value.updatedAt : new Date(0).toISOString();
    // The ledger used to be a product sales form (price x quantity plus three payments).
    // Every legacy sale becomes one credit line, and each recorded payment becomes a debit line,
    // so the running restan of old data stays exactly the same.
    const migratedLapakSales = rawLapakSales.flatMap((entry) => {
      if (!isRecord(entry)) return [entry];
      if ("kind" in entry && "amount" in entry && !("items" in entry) && !("totalAmount" in entry)) return [entry];
      const items = Array.isArray(entry.items) ? entry.items : [];
      const itemTotal = items.reduce((sum, item) => isRecord(item) ? sum + number(item.subtotal) : sum, 0);
      const totalAmount = number(entry.totalAmount, number(entry.total, itemTotal));
      const legacyLabel = text(entry.customerLabel).trim();
      // The old UI stored the generic label "B2C" rather than a real customer.
      const customerName = text(entry.customerName).trim() || (legacyLabel && legacyLabel.toUpperCase() !== "B2C" ? legacyLabel : "—");
      const id = text(entry.id) || `lapak-sale-${Math.random().toString(36).slice(2, 10)}`;
      const date = text(entry.date);
      const createdAt = text(entry.createdAt, fallbackCreatedAt);
      const description = items
        .map((item) => {
          if (!isRecord(item)) return "";
          const product = text(item.productName).trim();
          const quantity = number(item.quantity);
          const unit = text(item.unit).trim();
          return product ? `${product}${quantity ? ` · ${quantity} ${unit || ""}`.trimEnd() : ""}` : "";
        })
        .filter(Boolean)
        .join(", ");
      const rows: Record<string, unknown>[] = [];
      if (totalAmount > 0) {
        rows.push({ id: `${id}-kredit`, date, customerName, kind: "KREDIT", amount: totalAmount, note: description || "Penjualan", createdAt });
      }
      const legacyPayments: [unknown, unknown][] = [
        [entry.payment1 ?? entry.paidAmount, entry.payment1Date],
        [entry.payment2, entry.payment2Date],
        [entry.payment3, entry.payment3Date],
      ];
      for (const [index, [amount, paymentDate]] of legacyPayments.entries()) {
        const value = number(amount);
        if (value <= 0) continue;
        rows.push({ id: `${id}-debit-${index + 1}`, date: text(paymentDate) || date, customerName, kind: "DEBIT", amount: value, note: `Pembayaran ${index + 1}`, createdAt });
      }
      return rows;
    });
    if (migratedLapakSales.some((entry, index) => entry !== rawLapakSales[index])) migrated.lapakSales = migratedLapakSales;
  }
  const rawSourcings = value.sourcings;
  if (!Array.isArray(rawSourcings)) {
    migrated.sourcings = [];
  } else {
    const configuredSequence = isRecord(value.numberSequences) && typeof value.numberSequences.SOURCING === "number" && Number.isSafeInteger(value.numberSequences.SOURCING) && value.numberSequences.SOURCING >= 0
      ? value.numberSequences.SOURCING
      : 0;
    let nextSequence = configuredSequence;
    const usedSequences = new Set<number>();
    const sequences = rawSourcings.map((entry) => {
      const candidate = isRecord(entry) && typeof entry.sequence === "number" && Number.isSafeInteger(entry.sequence) && entry.sequence > 0
        ? entry.sequence
        : null;
      if (candidate !== null && !usedSequences.has(candidate)) {
        usedSequences.add(candidate);
        nextSequence = Math.max(nextSequence, candidate);
        return candidate;
      }
      do nextSequence += 1; while (usedSequences.has(nextSequence));
      usedSequences.add(nextSequence);
      return nextSequence;
    });
    const migratedSourcings = rawSourcings.map((entry, index) => {
      if (!isRecord(entry)) return entry;
      const currentFields = ["date", "sourceType", "name", "type", "weight", "unit", "price", "total", "payment1", "payment1Date", "payment2", "payment2Date", "payment3", "payment3Date", "note"];
      if (currentFields.every((field) => field in entry) && entry.sequence === sequences[index]) return entry;
      const number = (candidate: unknown, fallback: number) => typeof candidate === "number" && Number.isFinite(candidate) ? candidate : fallback;
      const text = (candidate: unknown, fallback = "") => typeof candidate === "string" ? candidate : fallback;
      const weight = number(entry.weight, number(entry.quantity, 0));
      const price = number(entry.price, number(entry.unitCost, 0));
      const oldTotal = number(entry.total, number(entry.totalCost, 0));
      const total = weight > 0 && price > 0 ? weight * price : oldTotal;
      const payment1 = number(entry.payment1, number(entry.paidAmount, 0));
      const payment1Date = text(entry.payment1Date, payment1 > 0 ? text(entry.date) : "");
      return {
        id: text(entry.id),
        sequence: sequences[index],
        date: text(entry.date),
        sourceType: entry.sourceType === "SUPPLIER" ? "SUPPLIER" : "BENGKELAN",
        name: text(entry.name, text(entry.sourceName)),
        type: text(entry.type, text(entry.productName)),
        weight,
        unit: text(entry.unit, "kg"),
        price,
        total,
        payment1,
        payment1Date,
        payment2: number(entry.payment2, 0),
        payment2Date: text(entry.payment2Date),
        payment3: number(entry.payment3, 0),
        payment3Date: text(entry.payment3Date),
        note: text(entry.note),
      };
    });
    if (migratedSourcings.some((entry, index) => entry !== rawSourcings[index])) migrated.sourcings = migratedSourcings;
  }
  migrate("supplierPayments", () => null);
  migrate("stockMovements", () => null);
  migrate("customerPrices", () => null);
  migrate("auditLogs", () => null);
  migrate("devidenExpenses", () => null);
  if (value.productions === undefined) migrated.productions = [];
  if (value.productionRecipes === undefined) migrated.productionRecipes = [];
  if (value.danaPlastik === undefined) migrated.danaPlastik = [];
  if (value.users === undefined) migrated.users = [defaultOwnerUser()];
  if (value.company === undefined) migrated.company = defaultCompanyProfile();
  else if (isRecord(value.company)) {
    const gaps = Object.entries(defaultCompanyProfile()).filter(([field]) => (value.company as Record<string, unknown>)[field] === undefined);
    if (gaps.length) migrated.company = { ...value.company, ...Object.fromEntries(gaps) };
  }
  return migrated;
}

const record = isRecord;

export function normalizeBusinessState(input: unknown): BusinessState {
  if (!record(input)) throw new Error("Format data tidak valid");
  const value = migrateLegacyState(input);
  for (const key of Object.keys(fields) as (keyof typeof fields)[]) {
    const entries = value[key];
    if (!Array.isArray(entries)) throw new Error(`Data ${key} tidak valid`);
    const ids = new Set<string>();
    for (const entry of entries) {
      if (!record(entry) || typeof entry.id !== "string" || !entry.id || ids.has(entry.id)) throw new Error(`Identitas ${key} tidak valid`);
      ids.add(entry.id);
      for (const field of fields[key]) {
        if (typeof entry[field] !== "string") throw new Error(`Kolom ${key}.${field} tidak valid`);
        const emptyAllowed = optionalDates.has(`${key}.${field}`) && entry[field] === "";
        if (["date", "startDate", "dueDate"].includes(field) && !emptyAllowed && !isBusinessDate(entry[field] as string)) throw new Error(`Tanggal ${key} tidak valid`);
      }
      for (const field of amounts[key]) {
        if (typeof entry[field] !== "number" || !Number.isFinite(entry[field]) || (!signedAmountsWithCommission.has(`${key}.${field}`) && (entry[field] as number) < 0)) throw new Error(`Angka ${key}.${field} tidak valid`);
      }
      if (key === "products") {
        if (typeof entry.trackStock !== "boolean") throw new Error("Mode stok produk tidak valid");
        if (typeof entry.manualCost !== "number" || !Number.isFinite(entry.manualCost) || entry.manualCost < 0) throw new Error("HPP manual produk tidak valid");
      }
      if (key === "invoices") {
        if (![
          "RESTAURANT",
          "ONLINE",
        ].includes(entry.salesChannel as string)) throw new Error("Channel invoice tidak valid");
        if (entry.inventoryMode !== undefined && !["STOCK", "NON_STOCK"].includes(entry.inventoryMode as string)) throw new Error("Mode inventory invoice tidak valid");
        if (entry.orderStatus !== undefined && (entry.salesChannel !== "ONLINE" || !ORDER_STATUSES.includes(entry.orderStatus as never))) throw new Error("Status pesanan tidak valid");
      }
      if (key === "operatingExpenses" && entry.salesChannel !== undefined && !["RESTAURANT", "ONLINE"].includes(entry.salesChannel as string))
        throw new Error("Channel pengeluaran tidak valid");
      if ((key === "suppliers" || key === "receipts") && !["RESTAURANT", "ONLINE"].includes(entry.salesChannel as string))
        throw new Error(`Channel ${key} tidak valid`);
      if (key === "sourcings") {
        if (!Number.isSafeInteger(entry.sequence) || (entry.sequence as number) <= 0) throw new Error("Nomor pengadaan tidak valid");
        if (!["SUPPLIER", "BENGKELAN"].includes(entry.sourceType as string)) throw new Error("Sumber pengadaan tidak valid");
        if (!(entry.name as string).trim() || !(entry.type as string).trim() || !(entry.unit as string).trim()) throw new Error("Detail pengadaan tidak valid");
        const calculatedTotal = (entry.weight as number) * (entry.price as number);
        if (!Number.isFinite(calculatedTotal) || calculatedTotal <= 0) throw new Error("Jumlah pengadaan tidak valid");
        const paymentDates = ["payment1Date", "payment2Date", "payment3Date"];
        for (const field of paymentDates) {
          const paymentDate = entry[field];
          if (typeof paymentDate !== "string" || (paymentDate && (!isBusinessDate(paymentDate) || paymentDate < (entry.date as string)))) throw new Error("Tanggal pembayaran pengadaan tidak valid");
        }
        const payments = [
          [entry.payment1, entry.payment1Date],
          [entry.payment2, entry.payment2Date],
          [entry.payment3, entry.payment3Date],
        ];
        for (const [amount, paymentDate] of payments) {
          if ((amount as number) > 0 && !(paymentDate as string)) throw new Error("Tanggal pembayaran pengadaan wajib diisi");
        }
        const paid = (entry.payment1 as number) + (entry.payment2 as number) + (entry.payment3 as number);
        if (paid > calculatedTotal) throw new Error("Pembayaran pengadaan melebihi jumlah");
      }
      if (key === "lapakSales") {
        if (!(entry.customerName as string).trim()) throw new Error("Pelanggan transaksi wajib diisi");
        if (!["KREDIT", "DEBIT"].includes(entry.kind as string)) throw new Error("Jenis transaksi buku tagihan tidak valid");
        if (!(entry.amount as number) || (entry.amount as number) <= 0) throw new Error("Nominal transaksi tidak valid");
      }
      if (key === "danaPlastik") {
        const error = validateDanaPlastikEntry({ date: entry.date, kind: entry.kind, amount: entry.amount, note: entry.note });
        if (error) throw new Error(`Dana Plastik: ${error}`);
      }
      if (key === "restaurants" && (!Number.isSafeInteger(entry.paymentTermDays) || (entry.paymentTermDays as number) > 3650)) throw new Error("Termin restoran tidak valid");
      if ((key === "invoices" || key === "payments") && entry.revision !== undefined && (!Number.isSafeInteger(entry.revision) || (entry.revision as number) < 0)) throw new Error("Revisi transaksi tidak valid");
      if (key === "receipts" && entry.paidAmount !== undefined && (typeof entry.paidAmount !== "number" || !Number.isFinite(entry.paidAmount) || entry.paidAmount < 0 || entry.paidAmount > (entry.subtotal as number))) throw new Error("Pembayaran supplier tidak valid");
      if (key === "receipts") {
        if (!["POSTED", "CANCELLED"].includes(entry.status as string)) throw new Error("Status penerimaan tidak valid");
        if (!Array.isArray(entry.items) || entry.items.length === 0) throw new Error("Item penerimaan tidak valid");
        for (const item of entry.items) {
          if (!record(item) || typeof item.productId !== "string" || ["manualQuantity", "digitalQuantity", "unitCost"].some((field) => typeof item[field] !== "number" || !Number.isFinite(item[field]) || (item[field] as number) < 0)) throw new Error("Detail item penerimaan tidak valid");
        }
      }
      if (key === "productions") {
        if (!Array.isArray(entry.materials) || entry.materials.length === 0 || !Array.isArray(entry.processCosts)) throw new Error("Riwayat produksi tidak valid");
        if (typeof entry.outputProductId !== "string" || !entry.outputProductId || typeof entry.outputQuantity !== "number" || entry.outputQuantity <= 0 || typeof entry.outputUnitCost !== "number" || entry.outputUnitCost < 0 || typeof entry.totalCost !== "number" || entry.totalCost < 0 || typeof entry.materialCost !== "number" || entry.materialCost < 0 || typeof entry.yieldRate !== "number" || entry.yieldRate <= 0) throw new Error("Ringkasan produksi tidak valid");
        for (const material of entry.materials) {
          if (!record(material) || typeof material.productId !== "string" || typeof material.quantity !== "number" || material.quantity <= 0 || typeof material.unitCost !== "number" || material.unitCost < 0 || typeof material.totalCost !== "number" || material.totalCost < 0) throw new Error("Bahan produksi tidak valid");
        }
        for (const cost of entry.processCosts) {
          if (!record(cost) || typeof cost.id !== "string" || typeof cost.name !== "string" || !cost.name.trim() || typeof cost.category !== "string" || typeof cost.amount !== "number" || cost.amount < 0) throw new Error("Biaya proses tidak valid");
        }
      }
      if (key === "productionRecipes") {
        if (!Array.isArray(entry.materials) || entry.materials.length === 0 || !Array.isArray(entry.processCosts) || !(entry.name as string).trim()) throw new Error("Resep produksi tidak valid");
        for (const material of entry.materials) {
          if (!record(material) || typeof material.productId !== "string" || typeof material.quantity !== "number" || material.quantity <= 0) throw new Error("Bahan resep tidak valid");
        }
        for (const cost of entry.processCosts) {
          if (!record(cost) || typeof cost.id !== "string" || typeof cost.name !== "string" || !cost.name.trim() || typeof cost.category !== "string" || typeof cost.amount !== "number" || cost.amount < 0) throw new Error("Biaya resep tidak valid");
        }
        if (entry.outputProductId !== undefined && typeof entry.outputProductId !== "string") throw new Error("Output resep tidak valid");
        if (entry.outputProductTemplate !== undefined) {
          const template = entry.outputProductTemplate;
          if (!record(template) || ["name", "category", "size", "unit"].some((field) => typeof template[field] !== "string") || typeof template.sellingPrice !== "number" || template.sellingPrice < 0) throw new Error("Template output resep tidak valid");
        }
      }
      if (key === "users") {
        if (!USER_ROLES.includes(entry.role as never) || !["ACTIVE", "INACTIVE"].includes(entry.status as string)) throw new Error("Pengguna tidak valid");
      }
      if (key === "invoices" && entry.directCosts !== undefined) {
        if (!Array.isArray(entry.directCosts)) throw new Error("Biaya internal invoice tidak valid");
        for (const cost of entry.directCosts) {
          if (!record(cost) || typeof cost.id !== "string" || typeof cost.name !== "string" || !DIRECT_COST_CATEGORIES.includes(cost.category as never) || typeof cost.amount !== "number" || !Number.isFinite(cost.amount) || cost.amount < 0) throw new Error("Biaya internal invoice tidak valid");
        }
      }
      if (key === "invoices") {
        if (!Array.isArray(entry.items)) throw new Error("Item transaksi tidak valid");
        const strings = ["productId"];
        const numbers = ["stockQuantity", "marginQuantity", "billingQuantity", "sellingPrice", "hpp", "subtotal", "hppTotal", "profit"];
        for (const item of entry.items) {
          if (!record(item) || strings.some((field) => typeof item[field] !== "string") || numbers.some((field) => typeof item[field] !== "number" || !Number.isFinite(item[field]) || (field !== "profit" && (item[field] as number) < 0))) throw new Error("Detail item transaksi tidak valid");
          if (item.inventoryCostTotal !== undefined && (typeof item.inventoryCostTotal !== "number" || !Number.isFinite(item.inventoryCostTotal) || item.inventoryCostTotal < 0)) throw new Error("Nilai stok invoice tidak valid");
          if (key === "invoices" && ["productName", "unit"].some((field) => item[field] !== undefined && typeof item[field] !== "string")) throw new Error("Informasi produk invoice tidak valid");
        }
      }
    }
  }
  if (!record(value.company) || companyFields.some((field) => typeof (value.company as Record<string, unknown>)[field] !== "string")) throw new Error("Profil bisnis tidak valid");
  if (value.numberSequences !== undefined && (!record(value.numberSequences) || Object.values(value.numberSequences).some((number) => !Number.isSafeInteger(number) || (number as number) < 0))) throw new Error("Urutan nomor tidak valid");
  const state = value as unknown as BusinessState;
  const normalizedSourcings = state.sourcings.every((item) => item.total === item.weight * item.price)
    ? state.sourcings
    : state.sourcings.map((item) => ({ ...item, total: item.weight * item.price }));
  const ledgerRows = state.lapakSales;
  return retainDocumentSequences({
    ...state,
    // Remove only obsolete batch lifecycle properties; preserve all business data.
    batches: state.batches.map((batch) => ({ id: batch.id, batchNumber: batch.batchNumber, startDate: batch.startDate, notes: batch.notes })),
    sourcings: normalizedSourcings,
    lapakSales: ledgerRows,
  });
}

export function createLocalBusinessStore(accessStorage: () => StorageAccess) {
  const serverSnapshot: StoreSnapshot = { state: seedBusinessState(), storageError: null };
  let snapshot = serverSnapshot;
  let loaded = false;
  let readable = false;
  let lastRaw: string | null = null;
  const listeners = new Set<() => void>();
  const publish = (next: StoreSnapshot) => {
    snapshot = next;
    listeners.forEach((listener) => listener());
  };
  function reload(notify = true) {
    loaded = true;
    let next: StoreSnapshot;
    try {
      const raw = accessStorage().getItem(BUSINESS_STORAGE_KEY);
      const state = raw === null ? seedBusinessState() : normalizeBusinessState(JSON.parse(raw));
      lastRaw = raw;
      readable = true;
      next = { state, storageError: null };
    } catch {
      readable = false;
      next = { state: snapshot.state, storageError: "Data lokal tidak dapat dibaca atau formatnya rusak. Penyimpanan diblokir agar data lama tidak tertimpa. Angka di layar belum terverifikasi; jangan hapus data browser." };
    }
    if (notify) publish(next);
    else snapshot = next;
  }
  const getSnapshot = () => {
    if (!loaded) reload(false);
    return snapshot;
  };
  return {
    getSnapshot,
    getServerSnapshot: () => serverSnapshot,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    reload: () => reload(),
    update: (updater: BusinessUpdater) => {
      getSnapshot();
      if (!readable) throw new BusinessPersistenceError(snapshot.storageError!);
      let candidate: BusinessState;
      try {
        const storage = accessStorage();
        if (storage.getItem(BUSINESS_STORAGE_KEY) !== lastRaw) {
          reload();
          throw new BusinessPersistenceError("Data berubah di tab lain. Belum ada perubahan yang disimpan; periksa data terbaru lalu coba lagi.");
        }
        candidate = normalizeBusinessState(updater(snapshot.state));
        const serialized = JSON.stringify(candidate);
        // Commit to disk first; a failed write never changes the business snapshot.
        storage.setItem(BUSINESS_STORAGE_KEY, serialized);
        lastRaw = serialized;
      } catch (error) {
        const message = error instanceof BusinessPersistenceError ? error.message : "Gagal menyimpan data lokal. Perubahan belum disimpan; input tetap tersedia. Periksa izin atau kapasitas penyimpanan browser, lalu coba lagi.";
        publish({ ...snapshot, storageError: message });
        throw new BusinessPersistenceError(message);
      }
      publish({ state: candidate, storageError: null });
    },
  };
}
