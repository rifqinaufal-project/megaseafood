# Product Requirements Document --- Sultan Seafood Business Management System

**Version:** 3.0\
**Status:** Consolidated PRD --- Existing System Baseline + New
Development\
**Date:** 9 November 2026\
**Platform:** Responsive web application\
**Language:** Indonesian UI\
**Currency:** Indonesian Rupiah (IDR)\
**Timezone:** Asia/Jakarta

**Requirement status labels** - **\[Existing\]** Available in one of the
current applications. - **\[Enhancement\]** Existing behavior to be
adapted for the unified application. - **\[New\]** Additional capability
requested for the consolidated product. - **\[Backlog\]** Known
hardening or future work, not assumed to be complete.

------------------------------------------------------------------------

## 1. Overview

### 1.1 Purpose

Sultan Seafood Business Management System is one website for two
separate seafood business models:

1.  **Lapak:** Batch-based financial tracking for supplier/trader
    commissions, supplier sourcing, bengkelan, direct B2C sales, and
    operating expenses. Lapak does **not** use full inventory or stock
    management.
2.  **Resto & Online:** A seafood supply ERP for supplier receipts,
    complete inventory, product costing, restaurant sales, online
    orders, invoices, customer payments, supplier payables, expenses,
    and profit reporting.

Both modules use one website, shared authentication, one global header,
and one sidebar. Their transactions, stock, expenses, payables,
receivables, and profit calculations remain separate.

### 1.2 Business Problem

**Lapak** - The current application records commission income from
suppliers and operating expenses. - It supports multiple commission or
expense rows in one submission, sharing a transaction date and optional
note. - The owner also needs to record goods taken from suppliers,
bengkelan goods taken from other stalls, and direct B2C sales. - These
activities must be grouped into an operational batch that can remain
open across multiple days. - Quantity and cost details are needed for
batch calculations, but a stock ledger, stock lots, stock allocation,
stock adjustment, and a global stock balance are not required.

**Resto & Online** - The current Sultan Seafood ERP already supports
product and supplier data, stock receipts, inventory batches, stock
movements, moving weighted average HPP, restaurant-specific prices,
invoices, customer payments, supplier payables, expenses, and reports. -
This existing ERP workflow must be preserved rather than replaced with
the simpler Lapak workflow. - Online sales must be recorded per order,
with a daily summary derived from those orders.

### 1.3 Main Goal

-   Preserve the existing Lapak commission and expense workflows.
-   Extend Lapak with operational batches, supplier sourcing, bengkelan,
    and B2C sales.
-   Keep Lapak free from full inventory management.
-   Preserve the existing Sultan Seafood ERP capabilities for Resto &
    Online.
-   Add individual online order entry and daily online sales summaries.
-   Use shared authentication and a unified navigation experience.
-   Provide separate module reports and an optional combined high-level
    overview without merging the underlying ledgers.

### 1.4 Users

The unified product uses the existing Sultan Seafood ERP user model:

-   **Owner:** Full access to both modules, users, business settings,
    internal financial data, and audit logs.
-   **Finance:** Access to permitted operational and financial
    functions.
-   **Staff:** Limited operational access. Staff may prepare Resto &
    Online invoice drafts but cannot access internal HPP, stock
    valuation, profit, margin, supplier debt, or internal reports.

For the MVP, Lapak financial records are restricted to Owner and
Finance. Staff access to Lapak is disabled unless separately approved.

Customers and suppliers do not receive internal application accounts.
Restaurant customers may access sanitized invoice previews through
public tokens.

### 1.5 Product Boundary

The website contains: - Global Overview - Lapak - Resto & Online -
Shared account and business settings

The global overview may show separate module totals and a combined
high-level profit figure. It must not combine transaction records,
stock, or detailed ledgers.

------------------------------------------------------------------------

## 2. Requirements

### 2.1 Platform and Access

-   **\[Existing/Enhancement\]** One responsive website for desktop,
    tablet, and mobile browsers.
-   **\[Existing\]** Use the Sultan Seafood ERP authentication and
    approval model as the shared identity system.
-   **\[Existing\]** Preserve Owner, Finance, and Staff roles, plus
    account statuses `PENDING`, `APPROVED`, and `REJECTED`.
-   **\[Enhancement\]** Migrate Lapak away from its hardcoded frontend
    login and local-only session into the shared authentication system.
-   All protected routes and data operations require an authenticated
    and approved user.
-   The MVP is online-first; offline transaction synchronization is not
    required.
-   Currency is IDR and business dates use Asia/Jakarta.
-   No multi-company, multi-branch, or multi-currency support is
    required.

### 2.2 Shared Application Shell

-   **\[Enhancement\]** One global header and one sidebar are displayed
    together on desktop.
-   The header contains the application identity, module switcher,
    active module label, and account menu.
-   The sidebar changes its navigation items based on the active module.
-   The sidebar is collapsible on desktop.
-   On mobile, use a compact header and navigation drawer or equivalent
    mobile navigation.
-   Switching modules must not change the user's role or mix data
    between modules.
-   Visual direction: simple, minimal, readable, professional, and
    moderately rounded.

### 2.3 Module Separation

  -----------------------------------------------------------------------
  Area                    Lapak                   Resto & Online
  ----------------------- ----------------------- -----------------------
  Commission income       Yes                     No

  Supplier/trader         Yes                     No
  commission history                              

  Supplier sourcing       Yes, batch-based        Yes, formal stock
                                                  receipts

  Bengkelan               Yes                     No

  B2C retail sales        Yes                     No

  Restaurant sales        No                      Yes

  Online orders           No                      Yes

  Full inventory          **No**                  **Yes**
  management                                      

  Stock lots and          **No**                  **Yes**
  movements                                       

  Costing                 Batch-level cost        Moving weighted average
                          snapshots               HPP

  Customer invoices       Not required for Lapak  Yes
                          MVP                     

  Partial customer        Not required for        Yes
  payments                default Lapak B2C       

  Supplier payables       Sourcing balance where  Formal supplier
                          applicable              bills/payments

  Operating expenses      Inside Lapak batch      Separate ERP ledger

  Profit reports          Per batch and period    Per invoice/order and
                                                  period
  -----------------------------------------------------------------------

Strict rules: 1. Lapak sourcing and sales must never create or update
Resto & Online stock. 2. Lapak must not have stock lots, stock
movements, stock allocation, stock adjustment, stock valuation, or stock
availability blocking. 3. Resto & Online stock must never be reduced by
Lapak transactions. 4. Lapak commissions and expenses must not enter
Resto & Online profit. 5. Resto & Online direct costs and operating
expenses must not enter Lapak profit. 6. The global overview may
aggregate module profit summaries, but must retain separate breakdowns
and drill-down destinations.

### 2.4 Lapak Requirements --- Batch-Based Financial Tracking

#### 2.4.1 Operational batch

-   **\[New\]** One Lapak batch represents one operating cycle of
    sourcing/taking goods and recording related commissions, sales, and
    expenses.
-   A batch may span multiple calendar days.
-   A batch remains `OPEN` while related transactions are still being
    entered.
-   The owner closes a batch when its financial activity is complete.
-   Daily reports use each entry's actual transaction date, even if
    several dates belong to one batch.
-   Preserve the existing multi-row entry behavior: several commission
    rows or expense rows can be saved together with one shared date and
    optional note. This is a **bulk-entry action**, not the definition
    of the operational batch.

#### 2.4.2 No Lapak inventory management

Lapak must not implement: - Product stock balances. - Inventory lots or
stock batches. - Stock movement ledger. - Stock reservation or stock
allocation. - Stock adjustment. - Stock valuation. - Stock availability
validation. - Automatic stock carry-forward between batches.

Quantity and weight may be stored on sourcing and sale lines for
transaction history and batch calculations. If useful, the system may
display an informational batch quantity remainder calculated from
recorded quantities. This is not an inventory balance, does not create
stock assets, does not block a sale, and is not carried to another batch
automatically.

If goods taken on Monday are still being sold on Tuesday, the sourcing
and Tuesday sale remain attached to the same open batch. The batch
remains open until the owner closes it.

#### 2.4.3 Commission income

-   **\[Existing/Enhancement\]** Record commission income from a
    supplier or trader.
-   Each entry includes batch, transaction date, supplier/trader,
    amount, and optional note.
-   Support fixed commission amounts.
-   **\[New\]** Support percentage-based commission calculations when
    the owner enters eligible sales value and the agreed rate.
-   Save rate and eligible sales value as snapshots.
-   Supplier/trader names support free-text entry and suggestions from
    previously used names.
-   Commission entries contribute to Lapak income and batch profit.

#### 2.4.4 Supplier sourcing and bengkelan

-   **\[New\]** Record goods taken or purchased from a regular supplier.
-   **\[New\]** Record bengkelan goods taken from another market stall
    or trading partner.
-   Both record types belong to an open Lapak batch.
-   Required fields: transaction date, source type (`SUPPLIER` or
    `BENGKELAN`), source name, product/seafood name, quantity/weight,
    unit, purchase price per unit, total acquisition amount, amount
    paid, outstanding amount, and optional notes.
-   Support multiple sourcing rows in one entry form.
-   Support partial payments and payment history when a sourcing amount
    is not fully paid.
-   These are financial and batch records only. They must not create
    inventory records or stock balances.
-   Preserve the unit cost used for profit calculations as a transaction
    snapshot.

#### 2.4.5 B2C retail sales

-   **\[New\]** Record direct sales to individual customers.
-   A sale belongs to an open Lapak batch and has its own transaction
    date.
-   Each sale may contain one or more product lines.
-   Each line records product/fish name, quantity/weight, unit, selling
    price, and subtotal.
-   The owner can record multiple sales across multiple days in the same
    batch.
-   Default B2C workflow is paid at the time of sale.
-   Sales must not create stock deductions.
-   Each sale line must preserve a cost basis. The owner may use a cost
    snapshot from a related sourcing record or enter/override the unit
    cost.
-   If a sale line has no cost basis, mark its profit as incomplete
    rather than assuming zero cost.

#### 2.4.6 Lapak expenses

-   **\[Existing/Enhancement\]** Record expenses inside an open Lapak
    batch.
-   Required fields: date, expense name/category, amount, and optional
    note.
-   Initial examples: plastic, ice, cigarettes, service/labor,
    transportation, and other expenses.
-   Preserve the existing expense-name master workflow: add, rename, and
    remove names while historical transaction labels remain unchanged.
-   Support multiple expense rows in one submission with a shared date
    and optional note.
-   Lapak expenses must not affect Resto & Online profit.

#### 2.4.7 Batch summary and profit

Each batch shows: - Commission income. - Supplier sourcing amount. -
Bengkelan sourcing amount. - B2C sales revenue. - Cost of goods sold for
recorded B2C sales. - Sourcing payments and outstanding balances. -
Operating expenses. - Estimated or final batch profit. - Optional
informational quantity summary by product.

``` text
Owned-Goods Gross Profit =
B2C Sales Revenue - Cost of Goods Sold

Lapak Batch Profit =
Commission Income
+ Owned-Goods Gross Profit
- Lapak Operating Expenses
```

Rules: - Do not deduct the full sourcing amount from profit if some
goods remain unsold. - Cost of goods sold is calculated from the cost
snapshot on the quantity actually sold. - If sale cost snapshots are
missing, show profit as incomplete. - Commission income is Lapak income.
Do not treat the full selling value of consignment goods as Lapak
profit. - Payments against sourcing debt affect payable/cash-flow
balances, not profit a second time. - Open batches show provisional
profit; closed batches show final profit based on recorded data. -
Closing requires confirmation. Reopening/correcting a closed batch must
be audited.

### 2.5 Resto & Online Requirements --- Existing ERP Baseline

#### 2.5.1 Users and permissions

-   **\[Existing\]** Owner, Finance, and Staff roles.
-   **\[Existing\]** Registration, Owner approval, and account statuses
    `PENDING`, `APPROVED`, and `REJECTED`.
-   **\[Existing\]** Staff may prepare invoice drafts but cannot issue
    invoices or view internal HPP, stock valuation, direct costs,
    profit, margin, supplier debt, or internal reports.
-   **\[Enhancement\]** Use one shared authentication/session layer for
    both modules.

#### 2.5.2 Products, suppliers, restaurants, and pricing

-   **\[Existing\]** Product catalog with name, optional SKU, category,
    size, unit, default selling price, and active/inactive status.
-   **\[Existing\]** Supplier/nelayan master.
-   **\[Existing\]** Restaurant/customer master with contact details,
    addresses, and payment terms.
-   **\[Existing\]** Default selling price and restaurant-specific
    product prices.
-   Inactive products, suppliers, and restaurants cannot be used in new
    transactions.
-   Historical invoice snapshots remain readable after master data
    changes.

#### 2.5.3 Full inventory management

-   **\[Existing\]** Supplier stock receipts, inventory batches, stock
    movements, minimum stock, and stock adjustments.
-   **\[Existing\]** Receipt supports manual and digital weight:
    -   Manual weight is the basis for supplier purchase value/payable.
    -   Digital weight is the quantity added to stock.
-   **\[Existing\]** Moving weighted average is the active HPP method.
-   **\[Existing\]** Purchase cost and HPP history are retained.
-   **\[Existing\]** Draft invoices do not reduce stock; issued invoices
    do.
-   Stock must not become negative.
-   Void and reject-return operations use stock reversal movements and
    must be idempotent.
-   The stock module includes product/stock, stock movements, weighing
    differences, and selling-price views.
-   Inventory and HPP are internal data and are not exposed to Staff or
    public invoice views.

#### 2.5.4 Restaurant invoices

-   **\[Existing\]** Create invoice drafts and issue invoices.
-   Select an active restaurant and one or more active products.
-   Apply restaurant-specific price before default product price.
-   Save selling price, HPP, product description, unit, quantities,
    discount, and cost values as transaction snapshots.
-   Support invoice date, due date, notes, and unique invoice numbering
    `INV/YYYY/MM/NNNN`.
-   Statuses: `DRAFT`, `ISSUED`, `PARTIALLY_PAID`, `PAID`, `OVERDUE`,
    and `VOID`.
-   Owner/Finance can issue invoices; Staff can only save drafts.
-   Issued invoices can currently be edited through a controlled
    transaction flow. Locking paid invoices or formal
    revision/credit-note workflows remain hardening decisions.
-   Void is restricted and returns stock through a reversal movement
    under existing rules.

#### 2.5.5 Weighing difference / billable weight

-   `quantity` is the stock quantity and HPP basis.
-   `marginQuantity` is additional billable quantity from weighing
    difference.
-   `billingQuantity = quantity + marginQuantity`.
-   Revenue = `billingQuantity × selling price`.
-   HPP and stock deduction use `quantity`, not `billingQuantity`.
-   The additional amount is shown internally as weighing
    margin/tonjolan bobot.

#### 2.5.6 Direct costs, operating expenses, and profit

-   **\[Existing\]** Direct invoice costs: packaging, ice, shipping,
    fuel, toll, parking, courier, product loss, and other costs.
-   Direct costs reduce transaction profit and do not appear on customer
    invoices.
-   **\[Existing\]** General operating expenses are recorded separately
    and reduce period net profit.

``` text
Billing Quantity = Stock Quantity + Margin Quantity
Invoice Subtotal = Sum(Billing Quantity × Selling Price Snapshot)
Invoice Total = Invoice Subtotal - Discount
Invoice HPP = Sum(Stock Quantity × HPP Snapshot)
Product Gross Profit = Invoice Total - Invoice HPP
Transaction Profit = Product Gross Profit - Direct Invoice Costs
Period Net Profit = Transaction Profit - Operating Expenses
```

HPP, supplier costs, direct costs, inventory value, profit, and margin
are internal data.

#### 2.5.7 Customer payments and receivables

-   **\[Existing\]** Full and partial customer payments.
-   Payment date, amount, method, reference, notes, and optional proof.
-   Payment proof is stored privately and accessed through time-limited
    signed URLs.
-   Receivable balance and overdue status.
-   Payment cancellation uses reversal/void and audit log, not silent
    deletion.

#### 2.5.8 Supplier payables

-   **\[Existing\]** Supplier bills may be created manually or from
    stock receipts.
-   Partial and full supplier payments.
-   Bill statuses: `OPEN`, `PARTIALLY_PAID`, `PAID`, `OVERDUE`, and
    `VOID`.
-   Supplier payment history and due dates remain traceable.

#### 2.5.9 Online orders

-   **\[New\]** Record every online sale as an individual order.
-   Capture channel/source, order date, customer details where
    available, products, quantities, selling prices, discount, payment,
    and delivery/direct costs.
-   Use the same product catalog, HPP, inventory, stock deduction,
    payment, and profit rules as restaurant sales.
-   Support individual order detail and receipt/PDF where required.
-   Provide an automatically calculated daily online summary.
-   Daily summary is an aggregation only and must not create duplicate
    revenue.

#### 2.5.10 Documents and public invoice

-   **\[Existing\]** Customer-facing invoice PDF.
-   **\[Existing\]** Public invoice preview through a secure token.
-   **\[Existing\]** WhatsApp share/copy action.
-   Public documents may show business identity, invoice number/status,
    dates, customer details, item descriptions, billable quantities,
    selling prices, discount, total, and payment account details.
-   Public documents must never show HPP, supplier, stock, direct
    internal costs, inventory value, profit, margin, private payment
    proof, or internal notes.
-   WhatsApp API automation and automatic email delivery remain backlog.

#### 2.5.11 Reports

Preserve current Resto & Online reports: - Sales report with period
filters, revenue, invoice count, transaction profit, HPP, sorting, and
CSV export. - Profit report with revenue, HPP, gross profit, direct
costs, transaction profit, operating expenses, net profit, paid-based
estimate, weighing margin, and margin. - Receivables report with invoice
totals, paid amounts, balances, and overdue information. - Supplier
payable report with bills, payments, balances, and due dates. - Direct
cost report with category totals and percentages. - Stock and inventory
movement reports. - **\[New\]** Online daily summary derived from
individual online orders.

### 2.6 Shared Reporting

-   Each module has its own dashboard and report filters.
-   Date filters use transaction date and Asia/Jakarta.
-   Global Overview shows separate Lapak and Resto & Online summaries.
-   A combined profit figure may be shown as a read-only sum of module
    results.
-   Combined reporting must not merge stock, supplier debt, customer
    receivables, or detailed transaction ledgers.
-   Reports distinguish revenue, commission income, HPP/COGS, direct
    costs, operating expenses, gross profit, and net profit.
-   Export permissions match report permissions.

### 2.7 Notifications and Feedback

Provide in-app feedback for successful saves, updates, deletes,
payments, batch closure, stock receipt/deduction, invoice issue/void,
and PDF generation. Show validation errors, insufficient ERP stock,
incomplete Lapak cost basis, payment overages, and network/export
failures.

External WhatsApp Business API, automatic email, SMS, and push
notifications are outside this scope unless separately approved.

------------------------------------------------------------------------

## 3. Core Features

### 3.1 Shared Authentication and User Management

**Existing** - Supabase Auth login and session for Sultan Seafood ERP. -
Owner approval for new accounts. - Owner, Finance, and Staff roles. -
User management and audit log.

**Enhancement** - Migrate Lapak users and access to the shared
authentication system. - Remove the Lapak prototype's hardcoded
`admin/admin` login and local-only session. - Apply module-level
permissions in server actions, RPC, and database policies. - Keep Staff
from accessing Lapak financial data by default.

### 3.2 Unified Header, Sidebar, and Module Switching

**New / Enhancement** - One global header and one sidebar displayed
together on desktop. - Header module switcher for `Lapak` and
`Resto & Online`. - Sidebar navigation changes based on active module. -
Active module is clearly labelled. - Collapsible desktop sidebar. -
Mobile navigation drawer and responsive pages.

Suggested navigation:

**Global** - Overview

**Lapak** - Dashboard - Batches - Commission - Sourcing & Bengkelan -
B2C Sales - Expenses - Reports

**Resto & Online** - Dashboard - Stock, Price & Cost - Invoices / Online
Orders - Payments - Expenses - Restaurants - Suppliers - Reports -
Notes - Settings (Owner)

### 3.3 Lapak Module

**A. Dashboard \[Enhancement\]** - Net profit for selected period. -
Commission income. - B2C sales revenue. - Sourcing and bengkelan
costs. - Operating expenses. - Open and closed batch count. - Recent
batch activity. - Top suppliers/traders by commission. - Expense
ranking.

**B. Operational Batch Management \[New\]** - Create batch with unique
batch number, start date, optional closing date, status, and notes. -
Keep a batch open across multiple days. - Add commission, sourcing,
bengkelan, B2C sales, and expenses to one batch. - Show provisional
profit. - Close with confirmation. - Reopen/correct a closed batch
through an audited action. - Distinguish an operational batch from a
multi-row bulk-entry submission.

**C. Commission Management \[Existing/Enhancement\]** - Preserve the
current multi-row commission form. - Supplier/trader name with
suggestions. - Fixed commission amount. - Optional percentage
calculation using eligible sales value and saved rate. - Transaction
date and shared note. - Commission history by partner and batch.

**D. Supplier Sourcing and Bengkelan \[New\]** - Record regular supplier
and bengkelan goods taken. - Product name, quantity, unit, unit cost,
total, date, source, amount paid, and outstanding amount. - Multiple
rows per entry. - Partial payments and payment history. - Link each
record to a batch. - No stock receipt or inventory balance.

**E. B2C Retail Sales \[New\]** - Record individual direct sales with
one or more product lines. - Record date, product, quantity, unit,
selling price, subtotal, and payment. - Link sale to an open batch. -
Preserve a cost basis per sale line. - No stock allocation or deduction.

**F. Expenses \[Existing/Enhancement\]** - Preserve multi-row expense
entry. - Manage expense-name options. - Record date, category/name,
amount, and note. - Add expense to an open batch. - Show category
totals.

**G. Lapak Reports \[Enhancement\]** - Daily, monthly, and yearly
income/expense reports. - Commission by supplier/trader. - Sourcing and
bengkelan report. - B2C sales report. - Batch profit report. - PDF and
XLSX export.

### 3.4 Resto & Online Module

**A. Master Data \[Existing\]** - Products, suppliers, restaurants,
categories, default prices, and restaurant-specific prices.

**B. Stock, Purchase Receipt, and HPP \[Existing\]** - Supplier receipts
with multiple product lines. - Manual and digital weight. - Receipt
numbering. - Inventory batches and stock movements. - Minimum stock and
warnings. - Moving weighted average HPP and HPP history. - Controlled
stock correction with reason and audit. - Supplier payable creation from
receipt when selected.

**C. Restaurant Invoices \[Existing\]** - Draft and issued invoices. -
Restaurant-specific price priority. - Multiple products per invoice. -
Stock quantity and billable weighing margin. - Discount and direct
costs. - HPP and selling-price snapshots. - Unique invoice number. -
Customer PDF, public preview, and WhatsApp share/copy. - Stock reduces
on issue, not draft.

**D. Online Orders \[New\]** - Individual order entry. - Channel/source
and customer details. - Product lines and stock allocation. - Price,
discount, payment, delivery, and direct costs. - Inventory deduction and
HPP calculation. - Daily summary derived from orders.

**E. Payments and Receivables \[Existing\]** - Full/partial payments. -
Private payment proof. - Outstanding balance and due dates. - Audited
payment reversal.

**F. Supplier Payables \[Existing\]** - Manual bill or bill from
receipt. - Partial/full supplier payment. - Outstanding and due-date
tracking.

**G. Costs and Reports \[Existing\]** - Direct invoice costs. - General
operating expenses. - Sales, profit, receivable, supplier payable,
stock, and direct-cost reports. - CSV sales export and PDF invoice.

### 3.5 Global Overview \[New\]

-   Separate Lapak and Resto & Online profit cards.
-   Combined high-level profit total.
-   Separate module revenue and cost summaries.
-   No combined stock card.
-   No combined supplier/customer balance ledger.
-   Every summary links to the relevant module dashboard.

------------------------------------------------------------------------

## 4. User Flow

### 4.1 Login and Module Selection

1.  User opens the unified website.
2.  User signs in through shared authentication.
3.  Backend checks account approval and role.
4.  Application opens Global Overview or the user's permitted default
    module.
5.  User selects Lapak or Resto & Online in the header.
6.  Sidebar updates to the selected module.
7.  Data requests are scoped to the selected module and role.

### 4.2 Lapak --- Create and Complete a Batch

1.  Owner/Finance opens Lapak.
2.  User creates a new batch.
3.  System generates a batch number and sets status to `OPEN`.
4.  User records commission entries from suppliers/traders.
5.  User records supplier sourcing and/or bengkelan goods taken.
6.  User records quantity, unit cost, total, and payment details.
7.  User records B2C sales as they occur, including product, quantity,
    selling price, and cost basis.
8.  User records plastic, ice, cigarettes, service, transport, and other
    expenses.
9.  The batch may receive entries on subsequent days.
10. System recalculates commission income, sales revenue, COGS,
    expenses, payable balances, and provisional profit.
11. User reviews the batch summary.
12. User closes the batch when its financial activity is complete.
13. System stores closing time and final summary.
14. Corrections after closing require an audited reopen/correction
    action.

No stock lot, stock movement, stock balance, or stock deduction is
created in this flow.

### 4.3 Lapak --- Bulk Commission or Expense Entry

1.  User opens Catat Transaksi inside an open batch.
2.  User selects Commission or Expense.
3.  User selects a transaction date.
4.  User enters one or more rows and an optional shared note.
5.  User saves.
6.  System validates all rows before saving.
7.  All rows are committed atomically.
8.  System refreshes batch totals and shows success.
9.  If save fails, no partial rows are committed and the user can retry.

### 4.4 Lapak --- Record Sourcing and Bengkelan

1.  User opens an open batch.
2.  User selects Sourcing & Bengkelan.
3.  User chooses Supplier or Bengkelan.
4.  User enters source name, date, product, quantity, unit, and purchase
    price.
5.  System calculates line total.
6.  User enters amount paid.
7.  System calculates outstanding balance.
8.  User saves.
9.  System updates batch sourcing summary.
10. No inventory balance changes.
11. Later payments are recorded against the sourcing record.

### 4.5 Lapak --- Record B2C Sale

1.  User opens an open batch.
2.  User selects B2C Sales.
3.  User enters sale date and one or more product lines.
4.  User enters quantity, selling price, and cost basis.
5.  System calculates revenue, cost, and estimated profit.
6.  User records payment.
7.  System saves the sale under the batch.
8.  Batch summary updates.
9.  No stock balance is checked or reduced.

### 4.6 Resto & Online --- Receive Stock

1.  Owner/Finance opens Resto & Online.
2.  User opens Stock, Price & Cost.
3.  User selects an active supplier and receipt date.
4.  User adds products with manual weight, digital weight, and purchase
    price.
5.  System calculates purchase value, weight difference, and effective
    cost.
6.  User chooses whether to create a supplier payable.
7.  User saves.
8.  System generates a unique receipt number.
9.  System creates inventory batches, increases stock based on digital
    weight, updates moving weighted average HPP, and records stock
    movements.
10. System creates supplier payable when selected.
11. System writes audit history.

### 4.7 Resto & Online --- Restaurant Invoice

1.  Owner/Finance or Staff opens invoice creation.
2.  User selects a restaurant.
3.  System loads payment terms and applicable product prices.
4.  User adds products and quantities.
5.  System applies restaurant-specific price before default price.
6.  User enters stock quantity and, where applicable, weighing margin.
7.  Authorized user enters discount and direct costs.
8.  System calculates billing quantity, revenue, HPP, costs, profit, and
    margin.
9.  Staff may save only a draft.
10. Owner/Finance may save or issue.
11. On issue, system assigns invoice number and deducts stock using
    stock quantity, not billable margin quantity.
12. System saves snapshots, stock movements, and financial records
    atomically.
13. System provides invoice detail, PDF, public preview, and WhatsApp
    share/copy.

### 4.8 Resto & Online --- Online Order

1.  Owner/Finance opens Online Orders.
2.  User creates an individual order.
3.  User selects channel/source and enters customer information where
    available.
4.  User adds products and quantities.
5.  System applies price and HPP rules.
6.  User enters discount, payment, and delivery/direct costs.
7.  System validates stock.
8.  User confirms the order.
9.  System saves the order and deducts stock using the same atomic rules
    as restaurant invoices.
10. The order appears in the date's online report.
11. Daily online summary aggregates orders without creating duplicate
    revenue.

### 4.9 Payments and Reports

1.  Owner/Finance opens the relevant invoice, supplier bill, or payment
    page.
2.  User enters date, amount, method, reference, and optional proof.
3.  System validates amount against outstanding balance.
4.  System updates paid and outstanding balances.
5.  System retains payment history and audit data.
6.  User opens module-specific Reports and selects a period.
7.  System displays module-specific calculations.
8.  User exports an allowed report.
9.  Global Overview displays separate module summaries and an optional
    combined high-level figure.

------------------------------------------------------------------------

## 5. Architecture

### 5.1 Main Components

-   **Users:** Owner, Finance, and Staff with role-based access.
-   **Web Frontend:** Shared header, module switcher, dynamic sidebar,
    dashboards, forms, tables, invoice views, and reports.
-   **Authentication/Authorization:** Shared Supabase Auth identity,
    approval status, role checks, database policies, and storage
    policies.
-   **Backend Actions/API/RPC:** Validates module-specific financial and
    inventory operations.
-   **Database:** Shared infrastructure with separate Lapak and Resto &
    Online business tables.
-   **Private Storage:** Payment proof and internal files.
-   **Public Document Layer:** Sanitized invoice preview and PDF.
-   **Export Service:** Internal reports in supported formats.

### 5.2 Sequence Diagram

``` mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as Unified Web UI
    participant Auth as Auth and Role Service
    participant API as Backend Actions / RPC
    participant DB as Database
    participant Storage as Private/Public Storage
    participant Docs as PDF and Export Service

    User->>UI: Sign in
    UI->>Auth: Authenticate
    Auth->>DB: Check profile, approval, and role
    DB-->>Auth: Approved user and role
    Auth-->>UI: Session and access context
    UI-->>User: Show Global Overview

    User->>UI: Select Lapak
    UI->>API: Request Lapak dashboard
    API->>DB: Read Lapak batches, commission, sourcing, sales, expenses
    DB-->>API: Lapak-only data
    API-->>UI: Lapak dashboard

    User->>UI: Save Lapak batch entries
    UI->>API: Submit commission / sourcing / bengkelan / B2C / expense
    API->>API: Validate Lapak rules and calculate batch summary
    API->>DB: Save Lapak records atomically
    DB-->>API: Save result
    API-->>UI: Updated batch and profit summary

    User->>UI: Switch to Resto & Online
    UI->>API: Request ERP dashboard
    API->>DB: Read ERP stock, invoices, payments, costs, reports
    DB-->>API: Resto & Online-only data
    API-->>UI: ERP dashboard

    User->>UI: Record supplier stock receipt
    UI->>API: Submit receipt and product weights
    API->>API: Validate supplier, products, weights, permissions
    API->>DB: Begin transaction
    API->>DB: Save receipt, inventory batch, stock movement, HPP history
    API->>DB: Save supplier payable when requested
    API->>DB: Commit transaction
    DB-->>API: Updated inventory and payable
    API-->>UI: Receipt confirmation

    User->>UI: Issue restaurant invoice or confirm online order
    UI->>API: Submit order, items, costs, stock allocation
    API->>DB: Validate current stock and role
    DB-->>API: Stock validation result
    API->>API: Calculate billing quantity, HPP, costs, profit
    API->>DB: Begin transaction
    API->>DB: Save invoice/order and item snapshots
    API->>DB: Save stock movements and allocations
    API->>DB: Save payment/receivable data
    API->>DB: Commit transaction
    DB-->>API: Invoice/order confirmation
    API-->>UI: Updated invoice, stock, and balance

    User->>UI: Request PDF or report
    UI->>API: Request module-scoped document
    API->>DB: Read authorized data
    DB-->>API: Document data
    API->>Docs: Generate sanitized public PDF or internal report
    Docs->>Storage: Store private file or create download response
    Storage-->>Docs: File reference
    Docs-->>UI: Export result
    UI-->>User: Download or share
```

### 5.3 Architecture Rules

-   Use one shared authentication identity and role system.
-   Enforce permissions in backend actions, RPC, RLS, and storage
    policies. UI hiding alone is insufficient.
-   Every query must be scoped to the correct module.
-   Lapak write operations must never call inventory functions.
-   Lapak records must never create stock lots or stock movements.
-   Resto & Online receipt, invoice issue, void, reject return, and
    stock adjustment must be atomic.
-   Financial calculations must be performed or verified on the backend.
-   Use idempotency protection for repeated submissions and reversal
    operations.
-   PDF generation failure must not roll back a saved transaction.
-   Public invoice endpoints must return sanitized fields only.
-   Payment proof remains private and is accessed through time-limited
    signed URLs.
-   Audit sensitive financial, role, HPP, invoice, payment, and stock
    operations.

------------------------------------------------------------------------

## 6. Database Schema

### 6.1 Entity Relationship Diagram

The diagram is a target logical schema. Existing tables may be reused or
migrated, but Lapak and Resto & Online business data must remain
separate.

``` mermaid
erDiagram
    USER_PROFILE {
        uuid id PK
        string full_name
        string role
        string approval_status
        datetime created_at
    }

    LAPAK_BATCH {
        uuid id PK
        string batch_number UK
        date start_date
        date closed_date
        string status
        string notes
        uuid created_by FK
        datetime created_at
        datetime closed_at
    }

    LAPAK_PARTNER {
        uuid id PK
        string name
        string partner_type
        string phone
        boolean is_active
    }

    LAPAK_COMMISSION {
        uuid id PK
        uuid batch_id FK
        uuid partner_id FK
        date transaction_date
        string calculation_type
        decimal eligible_sales_value
        decimal rate_snapshot
        decimal amount
        string notes
    }

    LAPAK_SOURCING {
        uuid id PK
        uuid batch_id FK
        uuid partner_id FK
        string source_type
        date transaction_date
        string product_name
        decimal quantity
        string unit
        decimal unit_cost_snapshot
        decimal total_cost
        decimal paid_amount
        decimal outstanding_amount
    }

    LAPAK_SOURCING_PAYMENT {
        uuid id PK
        uuid sourcing_id FK
        date payment_date
        decimal amount
        string payment_method
        string notes
    }

    LAPAK_SALE {
        uuid id PK
        uuid batch_id FK
        date transaction_date
        string customer_label
        decimal total_amount
        string payment_status
        string notes
    }

    LAPAK_SALE_ITEM {
        uuid id PK
        uuid sale_id FK
        string product_name
        decimal quantity
        string unit
        decimal selling_price_snapshot
        decimal unit_cost_snapshot
        decimal subtotal
        decimal cost_total
        decimal profit_amount
    }

    LAPAK_EXPENSE {
        uuid id PK
        uuid batch_id FK
        date expense_date
        string expense_name
        decimal amount
        string notes
    }

    LAPAK_EXPENSE_NAME {
        uuid id PK
        string name UK
        datetime created_at
    }

    ERP_PRODUCT {
        uuid id PK
        string sku
        string name
        string category
        string unit
        decimal default_selling_price
        decimal average_hpp
        decimal stock_balance
        decimal minimum_stock
        string status
    }

    ERP_SUPPLIER {
        uuid id PK
        string name
        string contact_name
        string phone
        string address
        string status
    }

    ERP_RESTAURANT {
        uuid id PK
        string name
        string contact_name
        string phone
        string billing_address
        integer payment_term_days
        string status
    }

    ERP_CUSTOMER_PRICE {
        uuid id PK
        uuid restaurant_id FK
        uuid product_id FK
        decimal selling_price
        date effective_from
        date effective_to
    }

    ERP_RECEIPT {
        uuid id PK
        uuid supplier_id FK
        string receipt_number UK
        date receipt_date
        decimal manual_weight_total
        decimal digital_weight_total
        decimal purchase_total
        string status
    }

    ERP_RECEIPT_ITEM {
        uuid id PK
        uuid receipt_id FK
        uuid product_id FK
        decimal manual_weight
        decimal digital_weight
        decimal unit_purchase_price
        decimal effective_unit_cost
        decimal subtotal
    }

    ERP_INVENTORY_BATCH {
        uuid id PK
        uuid receipt_item_id FK
        uuid product_id FK
        decimal quantity_received
        decimal quantity_remaining
        decimal unit_cost_snapshot
        date received_date
        string status
    }

    ERP_STOCK_MOVEMENT {
        uuid id PK
        uuid product_id FK
        uuid inventory_batch_id FK
        string movement_type
        decimal quantity
        decimal balance_after
        string reference_type
        uuid reference_id
        date movement_date
    }

    ERP_INVOICE {
        uuid id PK
        uuid restaurant_id FK
        string sales_channel
        string online_channel
        string invoice_number UK
        date invoice_date
        date due_date
        string status
        decimal subtotal
        decimal discount
        decimal total
        decimal paid_amount
        decimal outstanding_amount
        string public_token
    }

    ERP_INVOICE_ITEM {
        uuid id PK
        uuid invoice_id FK
        uuid product_id FK
        decimal stock_quantity
        decimal margin_quantity
        decimal billing_quantity
        decimal selling_price_snapshot
        decimal hpp_snapshot
        decimal subtotal
        decimal hpp_total
        decimal profit
    }

    ERP_INVOICE_BATCH_ALLOCATION {
        uuid id PK
        uuid invoice_item_id FK
        uuid inventory_batch_id FK
        decimal quantity
        decimal unit_cost_snapshot
    }

    ERP_DIRECT_COST {
        uuid id PK
        uuid invoice_id FK
        string category
        string description
        decimal amount
    }

    ERP_CUSTOMER_PAYMENT {
        uuid id PK
        uuid invoice_id FK
        date payment_date
        decimal amount
        string method
        string reference
        string proof_storage_path
        string status
    }

    ERP_SUPPLIER_BILL {
        uuid id PK
        uuid supplier_id FK
        uuid receipt_id FK
        string bill_number UK
        date bill_date
        date due_date
        decimal total_amount
        decimal paid_amount
        decimal outstanding_amount
        string status
    }

    ERP_SUPPLIER_PAYMENT {
        uuid id PK
        uuid supplier_bill_id FK
        date payment_date
        decimal amount
        string method
        string reference
    }

    ERP_OPERATING_EXPENSE {
        uuid id PK
        date expense_date
        string category
        string description
        decimal amount
        uuid created_by FK
    }

    AUDIT_LOG {
        uuid id PK
        uuid actor_id FK
        string module
        string entity_name
        uuid entity_id
        string action
        text before_data
        text after_data
        datetime created_at
    }

    PRIVATE_NOTE {
        uuid id PK
        uuid owner_id FK
        string title
        text content
        datetime created_at
        datetime updated_at
    }

    USER_PROFILE ||--o{ LAPAK_BATCH : creates
    USER_PROFILE ||--o{ ERP_OPERATING_EXPENSE : records
    USER_PROFILE ||--o{ AUDIT_LOG : performs
    USER_PROFILE ||--o{ PRIVATE_NOTE : owns

    LAPAK_BATCH ||--o{ LAPAK_COMMISSION : contains
    LAPAK_PARTNER ||--o{ LAPAK_COMMISSION : provides
    LAPAK_BATCH ||--o{ LAPAK_SOURCING : contains
    LAPAK_PARTNER ||--o{ LAPAK_SOURCING : supplies
    LAPAK_SOURCING ||--o{ LAPAK_SOURCING_PAYMENT : paid_by
    LAPAK_BATCH ||--o{ LAPAK_SALE : contains
    LAPAK_SALE ||--|{ LAPAK_SALE_ITEM : includes
    LAPAK_BATCH ||--o{ LAPAK_EXPENSE : contains
    LAPAK_EXPENSE_NAME ||--o{ LAPAK_EXPENSE : categorizes

    ERP_SUPPLIER ||--o{ ERP_RECEIPT : supplies
    ERP_RECEIPT ||--|{ ERP_RECEIPT_ITEM : contains
    ERP_PRODUCT ||--o{ ERP_RECEIPT_ITEM : received
    ERP_RECEIPT_ITEM ||--o{ ERP_INVENTORY_BATCH : creates
    ERP_PRODUCT ||--o{ ERP_INVENTORY_BATCH : has
    ERP_PRODUCT ||--o{ ERP_STOCK_MOVEMENT : moves
    ERP_INVENTORY_BATCH ||--o{ ERP_STOCK_MOVEMENT : records
    ERP_RESTAURANT ||--o{ ERP_CUSTOMER_PRICE : has
    ERP_PRODUCT ||--o{ ERP_CUSTOMER_PRICE : priced
    ERP_RESTAURANT ||--o{ ERP_INVOICE : receives
    ERP_INVOICE ||--|{ ERP_INVOICE_ITEM : contains
    ERP_PRODUCT ||--o{ ERP_INVOICE_ITEM : sold
    ERP_INVOICE_ITEM ||--o{ ERP_INVOICE_BATCH_ALLOCATION : allocates
    ERP_INVENTORY_BATCH ||--o{ ERP_INVOICE_BATCH_ALLOCATION : consumed_from
    ERP_INVOICE ||--o{ ERP_DIRECT_COST : incurs
    ERP_INVOICE ||--o{ ERP_CUSTOMER_PAYMENT : receives
    ERP_SUPPLIER ||--o{ ERP_SUPPLIER_BILL : billed
    ERP_RECEIPT ||--o{ ERP_SUPPLIER_BILL : may_create
    ERP_SUPPLIER_BILL ||--o{ ERP_SUPPLIER_PAYMENT : settled_by
```

### 6.2 Entity Explanation

  -----------------------------------------------------------------------
  Entity                              Purpose
  ----------------------------------- -----------------------------------
  `USER_PROFILE`                      Shared user profile, role, and
                                      approval status linked to
                                      authentication identity.

  `LAPAK_BATCH`                       One Lapak operating cycle that may
                                      span multiple dates and groups
                                      commission, sourcing, sales, and
                                      expenses.

  `LAPAK_PARTNER`                     Supplier, trader, or bengkelan
                                      source used by Lapak.

  `LAPAK_COMMISSION`                  Fixed or percentage-based
                                      commission income recorded in a
                                      Lapak batch.

  `LAPAK_SOURCING`                    Supplier purchase or bengkelan
                                      acquisition record. It stores
                                      quantity and cost but does not
                                      create stock.

  `LAPAK_SOURCING_PAYMENT`            Payment history for Lapak sourcing
                                      obligations.

  `LAPAK_SALE`                        B2C sale recorded within a Lapak
                                      batch.

  `LAPAK_SALE_ITEM`                   Product, quantity, selling price,
                                      and cost snapshot for each Lapak
                                      sale line.

  `LAPAK_EXPENSE`                     Plastic, ice, cigarettes, service,
                                      transport, and other expenses
                                      linked to a Lapak batch.

  `LAPAK_EXPENSE_NAME`                Master list of expense labels used
                                      by Lapak. Historical labels remain
                                      unchanged.

  `ERP_PRODUCT`                       Product catalog and stock/HPP
                                      values for Resto & Online only.

  `ERP_SUPPLIER`                      Supplier/nelayan master for Resto &
                                      Online purchasing.

  `ERP_RESTAURANT`                    Restaurant customer master and
                                      payment terms.

  `ERP_CUSTOMER_PRICE`                Restaurant-specific product price.

  `ERP_RECEIPT`                       Supplier stock receipt header,
                                      including receipt number and weight
                                      totals.

  `ERP_RECEIPT_ITEM`                  Product, manual weight, digital
                                      weight, purchase price, and
                                      effective cost on a receipt.

  `ERP_INVENTORY_BATCH`               Stock batch created by a receipt
                                      item, retaining quantity and cost
                                      layer.

  `ERP_STOCK_MOVEMENT`                Stock receipt, invoice deduction,
                                      void/reject return, and adjustment
                                      history.

  `ERP_INVOICE`                       Restaurant invoice or individual
                                      online order. `sales_channel`
                                      distinguishes `RESTAURANT` and
                                      `ONLINE`.

  `ERP_INVOICE_ITEM`                  Invoice/order item with stock
                                      quantity, billable margin quantity,
                                      selling price, HPP, and profit
                                      snapshots.

  `ERP_INVOICE_BATCH_ALLOCATION`      Allocation of issued invoice
                                      quantity to ERP inventory batches.
                                      Resto & Online only.

  `ERP_DIRECT_COST`                   Packaging, ice, shipping, fuel,
                                      toll, parking, courier, product
                                      loss, and other invoice-level
                                      costs.

  `ERP_CUSTOMER_PAYMENT`              Full/partial customer payment and
                                      private proof reference.

  `ERP_SUPPLIER_BILL`                 Supplier payable, created manually
                                      or from a receipt.

  `ERP_SUPPLIER_PAYMENT`              Payment history for a supplier
                                      bill.

  `ERP_OPERATING_EXPENSE`             General Resto & Online operating
                                      expenses, separate from direct
                                      invoice costs.

  `AUDIT_LOG`                         Actor, module, entity, action,
                                      time, and before/after data for
                                      sensitive changes.

  `PRIVATE_NOTE`                      Private notes accessible only to
                                      their owner.
  -----------------------------------------------------------------------

### 6.3 Database Rules

-   Use the existing Supabase Auth identity as the primary user
    identity.
-   Use UUID primary keys and foreign keys.
-   Use `DECIMAL/NUMERIC` for currency and weight; never use
    floating-point for financial values.
-   Keep Lapak and ERP entities separate, even if they refer to similar
    supplier or product names.
-   Do not create a shared stock table.
-   Do not create Lapak stock lots or stock movements.
-   Resto & Online inventory batches and stock movements only reference
    ERP products and ERP receipts/invoices.
-   Every Lapak financial record must belong to a batch.
-   A closed Lapak batch is read-only except through an audited
    correction workflow.
-   Resto & Online stock balances must never become negative.
-   Receipt and invoice numbers must be generated atomically in the
    database; cancelled numbers must not be reused.
-   Preserve price, HPP, commission, quantity, and cost snapshots.
-   A payment must reference exactly one valid parent transaction.
-   Use database transactions for stock and financial operations that
    update multiple records.
-   Apply RLS and storage policies by role, module, and record
    ownership.

------------------------------------------------------------------------

## 7. Design & Technical Constraints

### 7.1 Visual Design and Navigation

**Overall** - Simple, minimal, professional, and operationally
focused. - Moderately rounded cards, forms, dialogs, buttons, and
navigation containers. - Readable typography, clear hierarchy,
consistent spacing. - Neutral base colors with restrained module
accents. - Avoid excessive decoration, gradients, and dense dashboard
cards.

**Header** - Sultan Seafood identity/logo. - Module switcher: Lapak /
Resto & Online. - Active module label. - Notification area where
supported. - User profile and logout menu.

**Sidebar** - Displayed alongside the header on desktop. -
Collapsible. - Navigation changes with the active module. - Staff sees
only permitted routes. - On mobile, sidebar becomes a drawer or compact
navigation pattern.

**Lapak navigation** - Dashboard - Batches - Commission - Sourcing &
Bengkelan - B2C Sales - Expenses - Reports

**Resto & Online navigation** - Dashboard - Stock, Price & Cost -
Invoices / Online Orders - Payments - Expenses - Restaurants -
Suppliers - Reports - Notes - Settings (Owner)

### 7.2 UI/UX Rules

-   Forms use clear labels and validation messages.
-   Multi-row commission and expense forms remain quick to use.
-   Batch detail groups records by type and transaction date.
-   Batch status is displayed as text, not color alone.
-   Lapak screens must not show stock cards, stock balance, stock
    movement, or inventory navigation.
-   Lapak quantity/weight is transaction detail; any batch remainder is
    informational only.
-   Resto & Online invoice forms show stock availability to authorized
    users.
-   Financial totals, paid amount, and outstanding amount are clearly
    distinguished.
-   Staff cannot see internal HPP, profit, margin, supplier cost, or
    stock valuation.
-   Customer-facing invoice PDFs use a sanitized public data model.
-   Tables support pagination and responsive behavior.
-   Confirmation is required for batch closing, invoice issue, void,
    payment reversal, and stock adjustment.

### 7.3 Performance Expectations

Targets to validate in the integrated environment: - Dashboard initial
load: under 3 seconds under normal network conditions. - Standard save:
under 2 seconds under normal conditions. - ERP stock availability
validation: under 1 second for typical operational data. - Standard
report generation: under 5 seconds for normal data volume. - PDF invoice
generation: under 5 seconds for normal invoice size.

These are targets, not claims about current production measurements. Use
pagination, indexed filters, summary queries, and server-side
aggregation.

### 7.4 Security and Privacy

-   HTTPS is required.
-   Use Supabase Auth or the existing approved identity provider; do not
    retain Lapak hardcoded frontend credentials.
-   Enforce roles in backend actions, RPC, RLS, and storage policies.
-   Do not rely on hidden UI controls as the only permission check.
-   Staff cannot access HPP, supplier costs, stock valuation, direct
    internal costs, profit, margin, supplier payables, or internal
    financial reports.
-   Payment proofs are stored privately and accessed through short-lived
    signed URLs.
-   Public invoice endpoints and PDFs exclude internal data.
-   Audit sensitive operations: issue, edit, void, payment, reversal,
    HPP adjustment, stock adjustment, receipt, batch close/reopen, and
    user approval.
-   Database functions with financial or stock effects must not be
    callable by anonymous users.
-   User-facing errors must not expose database secrets or internal
    stack traces.

### 7.5 Data Integrity and Failure Handling

  -----------------------------------------------------------------------
  Scenario                            Required behavior
  ----------------------------------- -----------------------------------
  Login or approval fails             Block workspace access and show a
                                      clear message.

  Module switch request fails         Keep the current module active and
                                      show an error.

  Duplicate Lapak submission          Use idempotency protection; do not
                                      create duplicate rows.

  Lapak batch save fails              Roll back all rows in that
                                      submission and retain form data
                                      where possible.

  Entry added to closed batch         Reject and explain that the batch
                                      is closed.

  Lapak sale has no cost basis        Mark profit incomplete; never
                                      assume zero cost.

  Lapak sourcing payment exceeds      Reject or require controlled
  outstanding                         correction.

  ERP stock receipt fails             Do not create partial receipt,
                                      batch, movement, or payable.

  ERP sale has insufficient stock     Reject issue/confirmation and show
                                      available quantity.

  ERP invoice issue fails             Roll back invoice status, stock
                                      movement, allocation, and balance
                                      changes.

  Invoice PDF generation fails        Keep the saved invoice and allow
                                      PDF regeneration.

  Payment save fails                  Do not update balances; allow safe
                                      retry.

  Payment exceeds outstanding         Reject or require controlled
                                      correction.

  Void/reversal is retried            Ensure reversal is idempotent;
                                      return stock only once.

  Public token is invalid/expired     Deny access without exposing
                                      internal invoice data.

  Payment proof URL expires           Authorized user can request a new
                                      signed URL.

  Report export fails                 Show an error and allow retry with
                                      the same filters.

  Network interrupted during save     Check transaction status before
                                      retrying to avoid duplicates.

  Historical master data changes      Preserve transaction snapshots.

  Lapak batch is closed               Prevent ordinary edits; require
                                      audited reopen/correction.
  -----------------------------------------------------------------------

### 7.6 Existing Technical Baseline and Migration Constraints

**Sultan Seafood ERP** - Current implementation uses a React/TypeScript
web application and Supabase. - Existing migrations, server actions/RPC,
RLS, invoice logic, stock logic, and storage rules must be inspected
before modification. - Preserve existing receipt, HPP, invoice, payment,
supplier bill, report, and audit behavior. - Do not rebuild the ERP data
model only to match the new visual shell.

**Lapak Hj TIK MT** - Current implementation is a single-admin financial
tracking prototype. - Its hardcoded frontend login and local-only
session are not suitable for production authentication. - Its current
prototype-level open RLS policies must not be copied into the unified
production security model. - Current data includes traders, commissions,
expense names, and expenses. - Preserve and migrate historical
commission and expense data. - Add operational batch, sourcing,
bengkelan, B2C sales, and sourcing payment records. - Map old commission
and expense records into a clearly labelled legacy/import batch or
retain date-based legacy grouping. Do not invent missing sourcing or
sales data.

### 7.7 MVP Acceptance Criteria

1.  Owner and Finance sign in through one shared authentication system.
2.  Existing ERP roles and account approval continue to work.
3.  Lapak and Resto & Online are accessible through one header module
    switcher.
4.  Sidebar navigation changes with the active module.
5.  Existing Lapak commission and expense functions are preserved.
6.  Lapak supports operational batches spanning multiple days.
7.  Lapak supports supplier sourcing, bengkelan, and B2C sales within a
    batch.
8.  Lapak supports partial payment tracking for sourcing obligations
    where applicable.
9.  Lapak calculates batch profit from commission income, B2C gross
    profit, and batch expenses.
10. Lapak does not create stock balances, inventory batches, stock
    movements, or stock deductions.
11. Resto & Online preserves product, supplier, restaurant, pricing,
    receipt, inventory, HPP, invoice, payment, payable, expense, and
    reporting workflows.
12. Resto & Online online orders can be recorded individually.
13. Daily online summaries aggregate orders without duplicate revenue.
14. Resto & Online stock is reduced only when an invoice/order is issued
    or confirmed under the existing business rule.
15. Public invoice previews and PDFs exclude internal financial data.
16. Role permissions are enforced by backend and database policies.
17. Global Overview shows separate module figures and an optional
    combined high-level profit figure.
18. Failed operations do not leave partial stock or financial updates.
19. Historical records from both applications are migrated without
    changing original transaction values and dates.
20. Audit logs capture sensitive changes and corrections.

### 7.8 Assumptions and Decisions to Confirm During Technical Design

-   A Lapak operational batch is one multi-day business cycle. Existing
    multi-row entry remains a bulk-entry interaction inside that cycle.
-   Lapak quantity remainder, if displayed, is informational and
    batch-scoped. It is not stock and does not drive stock availability
    validation.
-   Lapak B2C sale lines require a cost basis. The owner may select a
    related sourcing cost snapshot or enter a unit cost.
-   Lapak commission may be fixed or calculated from eligible sales
    value and a percentage.
-   Lapak B2C sales are assumed paid at sale time unless a receivable
    workflow is later requested.
-   Lapak sourcing may be partially paid; payment history is retained.
-   Resto & Online online sales are recorded per order; daily summaries
    are derived.
-   Resto & Online continues using its existing moving weighted average
    HPP and inventory batch behavior.
-   The two modules do not share stock, sourcing, or profit
    calculations.
-   Staff access to Lapak is disabled by default; future Staff
    permission must be explicitly defined.
-   Tax calculation, payment gateway, bank reconciliation, automatic
    WhatsApp API, email automation, multi-warehouse, and native mobile
    applications are outside this scope unless separately approved.

### 7.9 Production Readiness Backlog

**P0 --- Financial and inventory hardening** - Define formal rules for
editing invoices that already have payments. - Add automatic
reconciliation between stock movements, inventory batches, and product
stock balances. - Add end-to-end tests for invoice void, invoice edit,
reject, payment reversal, and stock reversal. - Verify database
migrations and RPC functions in the deployment environment. - Measure
dashboard, table, and report performance using realistic operational
data.

**P1 --- Operational improvements** - Complete supplier returns,
customer returns, damaged/expired goods, and internal-use workflows in
the UI. - Make report filters consistent for restaurant, product,
supplier, and status. - Provide readable HPP/price history from product
UI. - Add operating-expense proof uploads. - Add invoice email templates
and delivery. - Add WhatsApp Business API integration if required.

**P2 --- Future expansion** - Bank reconciliation. - Payment gateway. -
Tax configuration and tax invoice support. - Multi-warehouse or
multi-branch support. - Customer portal with login and order history. -
Native mobile application.
