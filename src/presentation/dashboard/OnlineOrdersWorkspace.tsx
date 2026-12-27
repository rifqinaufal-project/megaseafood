"use client";

import { useMemo, useState } from "react";
import { Edit2, Plus } from "lucide-react";
import type { BusinessCommands } from "@/src/application/use-cases/business-commands";
import type { Module } from "@/src/domain/dashboard";
import { formatRupiah, type BusinessState, type Invoice } from "@/src/domain/business-state";
import { DeleteInvoice, InvoiceDetail, InvoiceEditor } from "@/src/presentation/dashboard/InvoiceWorkspace";
import {
  Cell,
  PageHead,
  RestoPrimaryButton,
  SearchBox,
  Table,
} from "@/src/presentation/dashboard/resto-ui";
import { confirmDiscardChanges } from "@/src/presentation/dashboard/unsaved-changes";

type Notify = (message: string, tone?: "success" | "error" | "info") => void;

type OnlineOrdersWorkspaceProps = {
  business: BusinessState;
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
  initialInvoiceId?: string;
};

type OrderStatus = NonNullable<Invoice["orderStatus"]>;

const orderStatusLabels: Record<OrderStatus, string> = {
  NEW: "Baru",
  PACKING: "Dikemas",
  SHIPPED: "Dikirim",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

const money = (value: number) => `Rp ${formatRupiah(value)}`;

/** Keeps Online focused on recording orders rather than presenting invoices. */
export default function OnlineOrdersWorkspace({
  business,
  commands,
  onNotify,
  onNavigate,
  initialFormOpen = false,
  initialInvoiceId,
}: OnlineOrdersWorkspaceProps) {
  const initialInvoice = initialInvoiceId
    ? business.invoices.find((item) => item.id === initialInvoiceId && item.salesChannel === "ONLINE")
    : undefined;
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [view, setView] = useState<"list" | "create" | "detail" | "edit">(() =>
    initialInvoice ? (initialFormOpen ? "edit" : "detail") : initialFormOpen ? "create" : "list",
  );
  const [selectedInvoiceId, setSelectedInvoiceId] = useState(initialInvoice?.id);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const selectedInvoice = selectedInvoiceId
    ? business.invoices.find((item) => item.id === selectedInvoiceId && item.salesChannel === "ONLINE")
    : undefined;

  const orders = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return business.invoices
      .filter((item) => item.salesChannel === "ONLINE")
      .filter((item) => {
        const matchesQuery = `${item.invoiceNumber} ${item.customerName}`.toLowerCase().includes(normalizedQuery);
        const matchesStatus = statusFilter === "ALL" || (item.orderStatus ?? "UNSET") === statusFilter;
        return matchesQuery && matchesStatus;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [business.invoices, query, statusFilter]);

  const goToList = () => {
    const accepted = onNavigate?.("online", "Pesanan");
    if (onNavigate && accepted === false) return false;
    setSelectedInvoiceId(undefined);
    setDeleteOpen(false);
    setView("list");
    return true;
  };
  const requestBack = () => {
    if (onNavigate || confirmDiscardChanges()) goToList();
  };
  const showInvoice = (id: string, skipUnsavedCheck = false) => {
    const accepted = onNavigate?.("online", "Pesanan", false, id, undefined, undefined, skipUnsavedCheck);
    if (onNavigate && accepted === false) return false;
    setSelectedInvoiceId(id);
    setDeleteOpen(false);
    setView("detail");
    return true;
  };
  const closeAfterSave = (id: string) => showInvoice(id, true);

  const openCreate = () => {
    if (onNavigate) {
      onNavigate("online", "Pesanan", true);
      return;
    }
    setSelectedInvoiceId(undefined);
    setView("create");
  };
  const openDetail = (invoice: Invoice) => {
    showInvoice(invoice.id);
  };
  const openEdit = (invoice: Invoice) => {
    if (onNavigate) {
      onNavigate("online", "Pesanan", true, invoice.id);
      return;
    }
    setSelectedInvoiceId(invoice.id);
    setView("edit");
  };

  if (initialInvoiceId && !initialInvoice) {
    return (
      <div className="workspace-page online-orders-workspace">
        <PageHead
          eyebrow="Online / Pencatatan"
          title="Pesanan tidak ditemukan"
          description="Nomor pesanan pada tautan ini tidak tersedia atau sudah dihapus."
        >
          <RestoPrimaryButton type="button" onClick={() => onNavigate?.("online", "Pesanan")}>
            Kembali ke daftar pesanan
          </RestoPrimaryButton>
        </PageHead>
      </div>
    );
  }

  if (view === "create" || (view === "edit" && selectedInvoice)) {
    return (
      <InvoiceEditor
        key={view === "edit" ? selectedInvoice!.id : "new-online-order"}
        business={business}
        commands={commands}
        onNotify={onNotify}
        initialInvoice={view === "edit" ? selectedInvoice : undefined}
        onCancel={requestBack}
        onSaved={closeAfterSave}
        channel="ONLINE"
        confirmOnCancel={false}
      />
    );
  }

  if (view === "detail" && selectedInvoice) {
    return (
      <div className="workspace-page online-orders-workspace invoice-workspace">
        <InvoiceDetail
          invoice={selectedInvoice}
          business={business}
          onNotify={onNotify}
          onEdit={() => openEdit(selectedInvoice)}
          onBack={requestBack}
          onPayment={() => {}}
          onDelete={() => setDeleteOpen(true)}
          onEditPayment={() => {}}
          onDeletePayment={() => {}}
          onOrderStatusChange={(status) => {
            const result = commands.updateOrderStatus(selectedInvoice.id, status, selectedInvoice.revision ?? 0);
            onNotify(result.message, result.ok ? "success" : "error");
          }}
        />
        {deleteOpen && (
          <DeleteInvoice
            invoice={selectedInvoice}
            business={business}
            commands={commands}
            onNotify={onNotify}
            onCancel={() => setDeleteOpen(false)}
            onDeleted={() => {
              goToList();
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div className="workspace-page online-orders-workspace">
      <PageHead
        eyebrow="Online / Pencatatan"
        title="Pesanan Online"
        description="Catat pesanan online dan pantau status operasionalnya dalam satu tabel."
      >
        <RestoPrimaryButton type="button" onClick={openCreate}>
          <Plus size={16} /> Catat Pesanan
        </RestoPrimaryButton>
      </PageHead>

      <section className="panel">
        <div className="resto-toolbar resource-toolbar">
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder="Cari nomor pesanan atau pelanggan..."
          />
          <label>
            Status pesanan
            <select aria-label="Filter status pesanan" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="ALL">Semua status</option>
              <option value="UNSET">Belum ditentukan</option>
              {Object.entries(orderStatusLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
        </div>
        <Table
          columns={["Tanggal", "Nomor Pesanan", "Pelanggan", "Ringkasan Produk", "Total", "Status Pesanan", "Aksi"]}
          count={orders.length}
          empty={query || statusFilter !== "ALL" ? "Tidak ada pesanan yang cocok." : "Belum ada pesanan. Gunakan Catat Pesanan untuk mulai."}
        >
          {orders.map((order) => (
            <tr key={order.id} className="row-clickable" onClick={() => openDetail(order)}>
              <Cell label="Tanggal" className="nowrap">{order.date}</Cell>
              <Cell label="Nomor Pesanan" className="resource-primary-cell">
                <button className="text-link" type="button" onClick={(event) => { event.stopPropagation(); openDetail(order); }}>
                  {order.invoiceNumber}
                </button>
              </Cell>
              <Cell label="Pelanggan" className="cell-wrap"><strong>{order.customerName}</strong></Cell>
              <Cell label="Ringkasan Produk" className="cell-wrap">
                {order.items.map((item) => item.productName ?? business.products.find((product) => product.id === item.productId)?.name ?? "Produk tidak ditemukan").join(", ") || "—"}
              </Cell>
              <Cell label="Total" className="num nowrap">{money(order.total)}</Cell>
              <Cell label="Status Pesanan" className="nowrap">
                <span className={`status status-${order.orderStatus === "CANCELLED" ? "nonaktif" : order.orderStatus ? "berjalan" : "tercatat"}`}>
                  {order.orderStatus ? orderStatusLabels[order.orderStatus] : "Belum ditentukan"}
                </span>
              </Cell>
              <Cell label="Aksi" className="row-actions">
                <button className="secondary-outline-button compact" type="button" onClick={(event) => { event.stopPropagation(); openEdit(order); }}>
                  <Edit2 size={14} /> Edit
                </button>
              </Cell>
            </tr>
          ))}
        </Table>
      </section>

    </div>
  );
}
