"use client";

import { useMemo, useState } from "react";
import { Edit2, Plus } from "lucide-react";
import type { BusinessCommands } from "@/src/application/use-cases/business-commands";
import type { Module } from "@/src/domain/dashboard";
import { formatRupiah, type BusinessState, type Invoice } from "@/src/domain/business-state";
import { InvoiceEditor } from "@/src/presentation/dashboard/InvoiceWorkspace";
import {
  Cell,
  Modal,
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
  const [panel, setPanel] = useState<{ mode: "create" | "edit"; invoice?: Invoice } | null>(() =>
    initialInvoice ? { mode: "edit", invoice: initialInvoice } : initialFormOpen ? { mode: "create" } : null,
  );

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

  const closePanel = () => {
    const accepted = onNavigate?.("online", "Pesanan");
    if (onNavigate && accepted === false) return false;
    setPanel(null);
    return true;
  };
  const requestClose = () => {
    if (onNavigate || confirmDiscardChanges()) closePanel();
  };
  const closeAfterSave = () => {
    setPanel(null);
    onNavigate?.("online", "Pesanan", false, undefined, undefined, undefined, true);
  };

  const openCreate = () => setPanel({ mode: "create" });
  const openEdit = (invoice: Invoice) => setPanel({ mode: "edit", invoice });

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
            <tr key={order.id} className="row-clickable" onClick={() => openEdit(order)}>
              <Cell label="Tanggal" className="nowrap">{order.date}</Cell>
              <Cell label="Nomor Pesanan" className="resource-primary-cell">
                <button className="text-link" type="button" onClick={(event) => { event.stopPropagation(); openEdit(order); }}>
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

      {panel && (
        <Modal
          title={panel.mode === "edit" ? "Edit pesanan" : "Pesanan baru"}
          eyebrow="Online / Pencatatan"
          description="Isi pelanggan, produk, dan status operasional pesanan."
          onClose={requestClose}
          wide
        >
          <InvoiceEditor
            business={business}
            commands={commands}
            onNotify={onNotify}
            initialInvoice={panel.invoice}
            onCancel={requestClose}
            onSaved={closeAfterSave}
            channel="ONLINE"
            embedded
            confirmOnCancel={false}
          />
        </Modal>
      )}
    </div>
  );
}
