# Online Orders Table Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the Online workspace feel like a simple order-entry ledger: a table for recording orders and an in-page panel for creating or editing them, without invoice-detail workflow affordances.

**Architecture:** Keep the existing `Invoice` domain model, command layer, stock validation, auto-paid invariant, and canonical Online routes. Add a channel-specific Online workspace presentation that renders the existing editor inside an in-page panel and never exposes the shared invoice/payment detail view. Resto continues using `InvoiceWorkspace` unchanged.

**Tech Stack:** Next.js App Router, React client components, TypeScript, existing command/domain layer, Node test runner with `tsx`.

**Spec:** Conversation-approved design: table + Catat/Edit panel for Online order recording.

## Global Constraints

- Online orders remain automatically paid with zero outstanding balance.
- Existing internal `Invoice` records and document numbers remain for compatibility.
- Resto keeps Invoice, Pembayaran, Piutang, and due-date workflows.
- Online supplier debt and shared stock behavior remain available.
- No new dependency or alternate persistence model.

## Review Focus

- Clicking an Online row must open the edit panel, not an invoice-detail page; covered by the Online workspace render/navigation test.
- Creating an Online order from the table must open the recording panel with order language; covered by the create-panel render test.
- Online must not expose PDF, WhatsApp, digital invoice, payment, receivable, or due-date UI; covered by the panel and table assertions.
- Resto must still render its existing invoice/payment workspace; covered by the existing specialized-workspace test.
- Legacy Online payment aliases must still resolve to the order table; covered by navigation tests.

---

### Task 1: Add failing tests for the table-and-panel Online workspace

**Files:**
- Modify: `tests/invoice-workflow.test.ts`
- Modify: `tests/navigation.test.ts`

**Interfaces:**
- Consumes: `WorkspacePage`, `dashboardLocationFromPath`, existing fixture helpers.
- Produces: regression tests defining the table and panel behavior.

- [x] **Step 1: Write the failing render tests**
  - Render `WorkspacePage` with `module: "online"`, `page: "Invoices"`.
  - Assert visible table headings include `Tanggal`, `Nomor Pesanan`, `Pelanggan`, `Total`, and `Status`.
  - Assert the table has `Catat Pesanan` and does not contain `Invoice Digital`, `Kirim WhatsApp`, `Pembayaran`, or `Jatuh Tempo`.
  - Render with `initialFormOpen: true` and assert the panel uses `Pesanan baru` and has a close/cancel control.
  - Render with `initialInvoiceId` and assert it remains an edit panel, not `Detail pesanan`.
- [x] **Step 2: Add navigation assertions**
  - Assert `/dashboard/online/pesanan/<id>` resolves to the Online order location used by the new workspace.
  - Preserve assertions that `/dashboard/online/payments` and `/dashboard/online/pembayaran` resolve to the order list.
- [x] **Step 3: Run the focused tests and verify the expected failure**
  - Run: `npx tsx --test tests/invoice-workflow.test.ts tests/navigation.test.ts`
  - Expected: the new Online table/panel assertions fail because Online still dispatches to the invoice workspace/detail flow.

### Task 2: Build the Online table workspace using the existing editor/commands

**Files:**
- Create: `src/presentation/dashboard/OnlineOrdersWorkspace.tsx`
- Modify: `src/presentation/dashboard/WorkspacePage.tsx`
- Modify: `src/presentation/dashboard/InvoiceWorkspace.tsx`

**Interfaces:**
- Consumes: `BusinessState`, `BusinessCommands`, `InvoiceEditor`, `orderStatusLabels`, `onNavigate`, existing `InvoiceInput` validation path.
- Produces: `OnlineOrdersWorkspace` with props equivalent to the existing channel-specific workspace inputs.

- [x] **Step 1: Implement `OnlineOrdersWorkspace` table state**
  - Filter `business.invoices` to `salesChannel === "ONLINE"`.
  - Render searchable rows with order number, date, customer, total, operational status, and row actions.
  - Keep sorting/pagination behavior simple and consistent with the existing table primitives.
  - Use `Catat Pesanan` to set a create-panel state and row `Edit` actions to set an edit-panel state.
- [x] **Step 2: Add the in-page recording panel**
  - Render `InvoiceEditor` inside a panel/dialog container rather than routing to a detail page.
  - Add an `embedded`/panel presentation prop to `InvoiceEditor` so Online hides the full invoice page header and returns through the panel close action while preserving the existing product, stock, price, direct-cost, and command validation behavior.
  - Keep Online wording as Pesanan and preserve the automatic-paid behavior in commands.
- [x] **Step 3: Make row interactions panel-only for Online**
  - Row click and edit action open the panel directly.
  - Do not call `onNavigate` to an Online detail route from table rows or after save; close the panel and leave the table visible after a successful save.
  - Remove/omit Online PDF, WhatsApp, digital invoice, payment, receivable, and due-date actions from this workspace.
- [x] **Step 4: Dispatch Online to the new workspace**
  - In `WorkspacePage`, return `OnlineOrdersWorkspace` for Online order pages before the shared `InvoiceWorkspace` branch.
  - Keep `InvoiceWorkspace` for Resto `Invoices` and `Payments`.
- [x] **Step 5: Run focused tests and make them pass**
  - Run: `npx tsx --test tests/invoice-workflow.test.ts tests/navigation.test.ts tests/resto-reports.test.ts`
  - Expected: all focused tests pass, including the new Online table/panel assertions and existing Resto assertions.

### Task 3: Verify the complete behavior and update handoff

**Files:**
- Modify: `tests/invoice-workflow.test.ts` if any final regression coverage is needed.
- Modify: `docs/plans/dashboard-refactor.md`

- [x] **Step 1: Run the full verification suite**
  - Run `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build -- --webpack`, and `git diff --check`.
- [x] **Step 2: Update the dashboard handoff**
  - Record that Online is now a table-based order ledger with an in-page Catat/Edit panel and that Resto remains invoice-based.
- [x] **Step 3: Review the diff and working tree**
  - Confirm only the intended workspace, tests, plan/handoff files changed and no generated artifacts are included.
