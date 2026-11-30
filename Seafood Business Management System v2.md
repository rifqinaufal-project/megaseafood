# Product Requirements Document --- Seafood Business Management System

**Version:** 2.0\
**Status:** Consolidated MVP Specification\
**Platform:** Responsive web application\
**Primary language:** Indonesian\
**Currency:** Indonesian Rupiah (IDR)\
**Business timezone:** Asia/Jakarta (WIB)\
**Primary user:** Single business owner/admin

------------------------------------------------------------------------

## 1. Overview

### 1.1 Purpose

Seafood Business Management System is one web application for a business
owner who operates two distinct seafood business models:

1.  **Lapak:** A batch-based financial tracking operation that records
    supplier/trader commissions, goods taken from suppliers or through
    bengkelan, direct B2C sales, and operational expenses. Lapak does
    not require inventory or stock management.
2.  **Resto & Online:** A seafood supply and sales operation based on
    the OceanSupply ERP workflow. It manages products, suppliers, full
    inventory, restaurant and online orders, customer-specific prices,
    invoices, payments, direct costs, and profit.

The two models must be available through one login and one website, but
their transactions, stock records, expenses, receivables/payables, and
profit calculations must remain separate.

### 1.2 Business Problem

The owner needs to manage two operations with different workflows and
financial rules.

**Lapak problems** - Daily commission income and operating expenses are
currently difficult to consolidate. - Purchases or goods taken through
suppliers and bengkelan need to be grouped with the sales that follow. -
Several purchases, commission entries, sales, and expenses may belong to
one operating cycle. - The owner needs to know the profit for each cycle
and compare daily or monthly performance. - Full inventory tracking is
unnecessary for this model.

**Resto & Online problems** - Purchase costs and selling prices vary by
product, supplier, and restaurant. - Seafood stock must be recorded from
receipt through sale. - Restaurant and online orders need separate sales
records. - Customer-specific prices, invoices, partial payments,
receivables, packaging, shipping, and other direct costs affect
profit. - Internal costs and profit must not appear on customer-facing
invoices.

Combining both models in one undifferentiated transaction or inventory
ledger would produce incorrect stock balances and financial reports.

### 1.3 Main Goal

Provide one simple application that allows the owner to:

-   Switch between Lapak and Resto & Online from a shared interface.
-   Record Lapak activity by batch and calculate batch profit without
    maintaining stock balances.
-   Manage complete inventory for Resto & Online.
-   Track sales, purchases, commissions, payments, expenses, and profit
    using the correct rules for each model.
-   Review separate module dashboards and a combined high-level business
    summary.
-   Generate customer invoices and internal reports where applicable.

### 1.4 Target User

-   **Owner/Admin:** One authenticated user who manages both business
    models, master data, transactions, inventory, payments, expenses,
    and reports.
-   No staff accounts, role hierarchy, public customer accounts, or
    multi-company tenancy are required for the MVP.

### 1.5 Product Structure

The website has one global header and one persistent sidebar. The header
contains the application identity, module switcher, current module
indicator, and account actions. The sidebar displays navigation for the
active module.

**Global navigation** - Global Overview - Lapak - Resto & Online -
Settings

**Lapak sidebar** - Dashboard - Batches - Commissions - Suppliers /
Traders - Expenses - Reports

**Resto & Online sidebar** - Dashboard - Products - Suppliers -
Inventory - Restaurants - Online Orders - Sales / Invoices - Payments -
Direct Costs - Operating Expenses - Reports

The interface must make the active business model obvious. Switching
modules must not change or merge the underlying financial or inventory
records.

------------------------------------------------------------------------

## 2. Requirements

### 2.1 Platform and Access

-   Responsive web application for desktop, laptop, tablet, and
    smartphone browsers.
-   One owner/admin account with login authentication.
-   Online-only MVP. Offline data entry and synchronization are not
    required.
-   One shared application shell, header, and module-aware sidebar.
-   One database may host both modules, but each module must have
    separate business entities and financial ledgers.
-   All currency values use IDR.
-   Business dates are displayed in Asia/Jakarta time.

### 2.2 Module Separation

The application must enforce strict separation between the two models.

  -----------------------------------------------------------------------
  Data or function        Lapak                   Resto & Online
  ----------------------- ----------------------- -----------------------
  Batch records           Yes                     No

  Commission income       Yes                     No

  Bengkelan records       Yes                     Not part of this
                                                  workflow

  B2C retail sales        Yes                     No

  Restaurant sales        No                      Yes

  Online orders           No                      Yes

  Inventory management    No                      Yes, full inventory

  Supplier purchase costs Batch-level Lapak       Product purchase/stock
                          sourcing records        receipts and cost
                                                  history

  Invoice PDF             Not required for MVP    Yes

  Customer-specific       No                      Yes
  pricing                                         

  Direct transaction      Not a separate          Yes
  costs                   invoice-cost workflow   

  Operating expenses      Yes                     Yes, separate ledger

  Profit reporting        Per batch and Lapak     Per invoice/order and
                          period                  Resto & Online period
  -----------------------------------------------------------------------

The system must not: - Deduct Resto & Online stock when a Lapak
transaction is saved. - Add Lapak purchases or bengkelan quantities to
Resto & Online inventory. - Use Lapak expenses to calculate Resto &
Online profit, or vice versa. - Use a Lapak commission as Resto & Online
revenue. - Use a Resto & Online HPP or stock cost in Lapak batch
calculations.

The global overview may add together the two modules' reported profit
figures for a high-level summary, but it must preserve separate module
breakdowns and must not create a combined transaction ledger.

### 2.3 Lapak --- Batch-Based Financial Tracking

Lapak uses a batch as an operational and financial grouping.

**Batch definition** - One batch represents one cycle of goods taken or
sourced through suppliers/bengkelan and the related sales and
expenses. - A batch may span more than one calendar day. - A batch
remains open while its related activity is still being recorded. - A
batch is closed when the owner confirms that the cycle's purchases,
commissions, sales, and expenses have been recorded. - Daily and monthly
reports must use each transaction's actual date, even when several dates
belong to one batch.

**No inventory management** - Lapak does not maintain available stock
balances. - Lapak does not create stock lots or stock movement
records. - Lapak does not perform stock allocation or stock deduction. -
Quantity and weight may be recorded on sourcing and sales lines for
transaction and batch analysis, but they must not be presented as live
stock balances. - The application must not carry a Lapak stock balance
into another batch.

**Batch data** - Batch name or generated batch number. - Start date. -
Optional end/closing date. - Status: `OPEN` or `CLOSED`. - Notes. -
Created and updated timestamps.

**Records inside a batch** - Commission entries from
suppliers/traders. - Goods sourcing or taking records, including regular
supplier purchases and bengkelan. - Multiple B2C sales transactions. -
Operating expenses such as plastic, ice, cigarettes, service/labor,
transport, and other costs.

### 2.4 Lapak --- Commission Requirements

-   The owner can record commission income from a supplier or trader
    within a batch.
-   A commission entry must include transaction date, supplier/trader
    name, amount, and optional notes.
-   The system may store a commission rate when the agreement is
    percentage-based.
-   The commission amount may be calculated from an eligible sales value
    and the saved rate, or entered directly when the commission is
    provided as a fixed amount.
-   The applied rate and calculated amount must be saved as transaction
    snapshots.
-   Commission records must be included in Lapak batch profit and Lapak
    commission reports.
-   Changing a supplier's default commission rate must not change
    previously saved commission entries.

### 2.5 Lapak --- Supplier and Bengkelan Records

The owner can record goods taken or purchased for the Lapak business.

Each sourcing line may include: - Source type: `REGULAR_SUPPLIER` or
`BENGKELAN`. - Supplier or source market-stall name. - Transaction
date. - Fish/product name. - Size or description (optional). -
Quantity/weight and unit. - Purchase price per unit. - Line total. -
Amount paid and outstanding amount, if the transaction is payable. -
Notes.

Rules: - These are financial and batch records, not inventory
receipts. - The system must not add the quantities to a stock balance. -
Bengkelan cost must be included in the relevant batch's cost
calculation. - Partial payments may be recorded where the owner has not
paid the full sourcing amount. - Payment history must be retained. - A
payment against an existing payable reduces the outstanding balance; it
is not a second purchase expense.

### 2.6 Lapak --- B2C Sales

-   The owner can record multiple direct retail sales within one batch.
-   Each sale may contain one or more product lines.
-   Each line may include product/fish name, size/description, quantity
    or weight, unit, selling price, and subtotal.
-   The system calculates line totals and sale totals.
-   Sales may be entered after the goods have been sold.
-   Lapak sales do not allocate or deduct inventory.
-   The owner can record the payment amount and payment method if
    needed. The default B2C workflow is paid at the time of sale.
-   Each sale is associated with a batch and a transaction date.

### 2.7 Lapak --- Expenses

-   Expenses must be entered inside a batch.
-   Required fields: date, category, amount, and description.
-   Initial categories include plastic, ice, cigarettes, service/labor,
    transportation, and other.
-   The owner can create or rename expense categories.
-   Each expense contributes to the batch's profit calculation.
-   Expenses are not shared with the Resto & Online module.

### 2.8 Lapak --- Profit and Reporting Rules

Lapak profit must distinguish commission income from trading profit.

``` text
Lapak Batch Profit =
Commission Income
+ B2C Sales Revenue
- Sourcing Cost
- Lapak Operating Expenses
```

The batch summary must show each component separately: - Total
commission income. - Total B2C sales revenue. - Total regular supplier
sourcing cost. - Total bengkelan cost. - Total Lapak expenses. -
Estimated or final batch profit.

Where a batch contains goods that are not yet fully sold, the displayed
figure must be labelled as provisional. The MVP does not maintain stock
balances or automatically carry unsold quantities into another batch.
The owner is responsible for closing a batch only after the batch's
financial activity has been completed.

For clarity, the system must not describe the entire sourcing amount as
cost of goods sold for an incomplete batch without labelling the result
provisional. The final batch profit uses the batch's recorded revenue,
sourcing cost, commission, and expenses once the owner closes the batch.

Lapak reports: - Commission by supplier/trader. - Expenses by
category. - Sales by date. - Batch profit. - Daily, monthly, and yearly
Lapak summaries. - Open and closed batch summaries.

### 2.9 Resto & Online --- Product, Supplier, and Pricing Requirements

**Products** - SKU or unique product code. - Product name. - Category. -
Default unit, normally kg. - Active/inactive status. - Optional
description. - Current or default selling price, if configured.

**Suppliers** - Supplier name. - Contact name and phone. - Email/address
(optional). - Status. - Product purchase-cost history.

**Restaurants** - Restaurant name. - Contact person and phone. - Billing
and delivery addresses (optional). - Payment terms (optional). - Status.

**Online sales channel** - Support individual online orders. - Store
order date, channel/source (for example, WhatsApp, marketplace, or
other), customer details where available, order items, amount, payment,
and delivery-related costs. - Support a daily online summary
automatically derived from individual orders. - The daily summary is a
report/aggregation, not a second sale transaction. It must not duplicate
revenue.

**Pricing** - Product default selling price. - Restaurant-specific
product selling price. - Manual price override on a draft
order/invoice. - Save the applied price as a transaction snapshot.

### 2.10 Resto & Online --- Full Inventory Management

Resto & Online must have a complete inventory workflow.

**Stock receipt** - Record a purchase/receipt from a supplier. - Record
receipt date, supplier, product, quantity received, unit cost, and
reference/notes. - Each receipt line creates an inventory lot or
equivalent cost layer. - Increase available stock after the receipt is
successfully saved. - Preserve purchase cost history.

**Stock visibility** - Show on-hand quantity by product. - Show
available quantity and, where applicable, reserved quantity. - Show
stock movement history. - Show purchase/receipt history and cost per
lot. - Provide low-stock indicators based on an optional minimum-stock
setting.

**Stock deduction** - Sales to restaurants and online customers must
reduce Resto & Online stock. - Each sale line must be associated with
the inventory quantity and cost used for HPP. - For the MVP, the owner
manually selects the stock lot/cost layer used for each sale line. - The
system must reject a sale if the selected lot does not have sufficient
available quantity. - A sale must not reduce Lapak records or balances.

**Adjustments** - The owner can record a controlled stock adjustment for
correction or physical-count differences. - Every adjustment requires
date, product, quantity change, reason, and audit record. - Negative
stock is not allowed. - Stock receipt, sale deduction, and adjustment
must be recorded as stock movements.

**Costing** - Preserve the unit cost snapshot for every sale line. -
Calculate HPP from the selected lot/cost layer. - Changing a supplier
price later must not alter HPP for historical sales.

### 2.11 Resto & Online --- Orders, Invoices, Payments, and Costs

**Restaurant orders** - Create an order/invoice for a restaurant. - Add
one or more products. - Apply restaurant-specific or default selling
prices. - Allow controlled manual price override. - Record quantity,
unit, selling price, subtotal, discount, and total. - Save purchase
cost/HPP snapshots internally. - Reduce stock when the sale is
confirmed/issued. - Support full, partial, and deferred payment. -
Generate customer-facing PDF invoices.

**Online orders** - Record each order individually. - Include order
channel, customer information where available, order items, selling
price, discount, payment, and delivery/direct costs. - Support full and
partial payment according to the business's actual collection process. -
Generate an order receipt or PDF summary where needed. - Provide a daily
summary derived from all online orders for the selected date.

**Payments** - Store payment date, amount, method, reference, and
notes. - Support multiple payments against one invoice/order. -
Calculate paid amount and outstanding balance. - Status values: `DRAFT`,
`ISSUED`, `PARTIALLY_PAID`, `PAID`, `OVERDUE`, and `VOID`, where
applicable. - Do not allow an accidental payment to exceed the
outstanding amount without a controlled correction process.

**Direct costs** - Store costs associated with a specific invoice/order,
such as packaging, ice, shipping, fuel, toll, parking, courier, and
other direct costs. - Direct costs must be separate from customer-facing
invoice line items unless the owner explicitly chooses to charge them to
the customer. - Direct costs must not appear on customer PDFs by
default.

**Operating expenses** - Record general Resto & Online expenses
separately from direct order costs. - Required fields: date, category,
amount, and description. - These expenses must not affect Lapak profit.

### 2.12 Dashboards and Reporting

**Global overview** - Show separate Lapak and Resto & Online profit
cards. - Show combined high-level profit only as a read-only sum of the
two module summaries. - Provide links to open each module's own
dashboard. - Do not show a combined stock balance.

**Lapak dashboard** - Commission income today and by period. - Batch
sales revenue. - Sourcing costs. - Expenses. - Estimated/final batch
profit. - Open and closed batches. - Highest commission contributors, if
relevant.

**Resto & Online dashboard** - Sales by restaurant and online channel. -
Orders/invoices. - Revenue. - HPP. - Direct costs. - Operating
expenses. - Gross profit and estimated net profit. - Stock on hand and
low-stock items. - Receivables and payment status.

**Exports** - PDF and spreadsheet exports for module reports. -
Customer-facing invoices for Resto & Online. - No customer invoice
requirement for Lapak in the MVP.

### 2.13 Notifications and Feedback

Provide in-app feedback for: - Successful saves. - Successful payment
records. - Successful stock receipts and deductions. - Batch closing. -
Invoice generation. - Validation errors. - Insufficient Resto & Online
stock. - Outstanding payment warnings. - Failed save/export/PDF
operations.

External email, WhatsApp Business API, SMS, and push notifications are
outside the MVP.

------------------------------------------------------------------------

## 3. Core Features

### 3.1 Authentication and Shared Application Shell

-   One owner/admin login.
-   Shared global header.
-   Persistent sidebar on desktop.
-   Sidebar navigation changes based on the active module.
-   Header module switcher allows switching between Lapak and Resto &
    Online.
-   On mobile, show a compact top header and an accessible navigation
    drawer.
-   All routes and APIs require authentication.

### 3.2 Lapak Module

**Batch management** - Create, edit, view, and close a batch. - Generate
a unique batch number. - Record batch start date, optional end date,
status, and notes. - Display all commission, sourcing, sales, and
expense entries associated with the batch. - Show provisional figures
while open and final figures after closing. - Reopen a closed batch only
through a controlled correction flow with an audit record.

**Commission management** - Add commission by supplier/trader. - Support
percentage-based or fixed-amount commission entries. - Store rate and
amount snapshots. - Show commission history and contributor summaries.

**Supplier and bengkelan sourcing** - Record regular supplier and
bengkelan sourcing entries. - Record product, quantity/weight, unit
cost, and total. - Record amount paid and outstanding balance where
relevant. - Keep records inside the selected batch. - Do not create
inventory lots or stock balances.

**B2C sales** - Record one or multiple sale lines. - Associate every
sale with an open batch. - Calculate line totals and sale totals. - Do
not deduct inventory.

**Expenses** - Record date, category, amount, and description within a
batch. - Show expense breakdown by category.

**Lapak reports** - Batch profit and history. - Daily/monthly/yearly
commission and expense summaries. - Sales and sourcing summaries.

### 3.3 Resto & Online Module

**Master data** - Products, suppliers, restaurants, online channels, and
expense categories. - Restaurant-specific product prices. - Product
minimum-stock setting.

**Purchasing and inventory** - Record supplier purchases and stock
receipts. - Create stock lots/cost layers. - View stock by product and
lot. - Record sales deductions and manual stock adjustments. - Preserve
inventory movement history.

**Sales and invoices** - Create restaurant invoices and individual
online orders. - Add multiple products per order. - Apply default,
restaurant-specific, or manual selling prices. - Snapshot sale price and
HPP. - Generate PDF invoices/receipts. - Support controlled invoice
revision/cancellation.

**Payments and costs** - Record full and partial payments. - Track
receivables. - Record direct costs per order. - Record separate
operating expenses.

**Resto & Online reports** - Sales by restaurant, online channel,
product, and period. - HPP, direct costs, gross profit, and estimated
net profit. - Stock balances, stock movement, and low-stock report. -
Receivables and payment status. - Expense breakdown.

### 3.4 Global Overview and Settings

-   Show module-level financial summaries.
-   Provide separate module entry points.
-   Manage owner profile and login settings.
-   Manage shared UI preferences such as currency and date display.
-   Do not provide a global stock ledger.

------------------------------------------------------------------------

## 4. User Flow

### 4.1 Login and Module Selection

1.  Owner opens the website.
2.  Owner enters login credentials.
3.  System validates the account.
4.  System opens the global overview or the last selected module.
5.  Owner selects Lapak or Resto & Online from the header.
6.  Sidebar updates to show the selected module's navigation.

### 4.2 Lapak --- Create and Complete a Batch

1.  Owner opens Lapak.
2.  Owner selects Batches and creates a new batch.
3.  System generates a batch number and sets status to `OPEN`.
4.  Owner records commission entries from suppliers/traders.
5.  Owner records supplier sourcing or bengkelan entries, including
    product, quantity, purchase price, and payment details where
    applicable.
6.  Owner records B2C sales as they occur.
7.  Owner records plastic, ice, cigarettes, service, and other expenses
    in the same batch.
8.  System recalculates batch revenue, commission income, sourcing
    costs, expenses, and provisional profit.
9.  Owner reviews the batch summary.
10. When the cycle's financial activity is complete, owner closes the
    batch.
11. System stores the final summary and prevents ordinary edits.
12. Corrections require a controlled reopen/correction action and audit
    record.

No stock receipt, stock balance, stock allocation, or stock deduction is
performed in this flow.

### 4.3 Resto & Online --- Receive Stock

1.  Owner opens Resto & Online.
2.  Owner opens Purchasing/Inventory.
3.  Owner selects a supplier and records the purchase/receipt date.
4.  Owner adds products, quantities, and unit purchase costs.
5.  System validates the receipt.
6.  Owner saves the receipt.
7.  System creates stock lots/cost layers and increases available stock.
8.  System updates product stock summaries and purchase-cost history.

### 4.4 Resto & Online --- Restaurant Sale

1.  Owner opens Restaurants or Sales.
2.  Owner selects a restaurant.
3.  System loads restaurant-specific prices where configured.
4.  Owner adds one or more products and quantities.
5.  Owner manually selects the stock lot/cost layer for each item.
6.  System validates available stock.
7.  Owner confirms selling prices and any discount.
8.  System calculates revenue, HPP, direct costs, and estimated profit.
9.  Owner records full payment, partial payment, or no payment.
10. Owner issues the invoice.
11. System saves the invoice, stock movements, payment/receivable data,
    and financial snapshots atomically.
12. Owner downloads or shares the customer-facing PDF.
13. Later payments are recorded against the invoice.

### 4.5 Resto & Online --- Online Order

1.  Owner opens Online Orders.
2.  Owner creates an individual online order.
3.  Owner selects the channel/source and enters customer details where
    available.
4.  Owner adds products, quantities, and selling prices.
5.  Owner selects stock lots for each item.
6.  System validates stock and calculates totals and HPP.
7.  Owner records payment and delivery/direct costs.
8.  Owner confirms the order.
9.  System saves the order and deducts stock.
10. The daily online report automatically includes the order without
    creating a duplicate transaction.

### 4.6 Expenses and Reports

1.  Owner selects the active module.
2.  Owner opens that module's Expenses page.
3.  Owner records date, category, amount, and description.
4.  System updates only the selected module's financial reports.
5.  Owner opens Reports and selects a date range.
6.  System displays module-specific summaries.
7.  Owner exports PDF or spreadsheet reports.
8.  Global Overview displays a separate summary for each module and an
    optional combined high-level figure.

------------------------------------------------------------------------

## 5. Architecture

### 5.1 Components

-   **Owner:** Single authenticated user.
-   **Web Frontend:** Shared application shell, global header,
    module-aware sidebar, forms, tables, dashboard, and reports.
-   **Backend API:** Authentication, validation, module-specific
    business rules, calculations, stock operations, batch operations,
    and exports.
-   **Database:** Shared authentication and application infrastructure,
    with separate Lapak and Resto & Online business data domains.
-   **Document/Export Service:** Generates Resto & Online customer
    invoices and internal reports.

Frameworks are not locked by this PRD. The implementation team may
recommend a suitable stack, provided the separation and business rules
are preserved.

### 5.2 Architecture Sequence Diagram

``` mermaid
sequenceDiagram
    autonumber
    actor Owner
    participant UI as Web Frontend
    participant API as Backend API
    participant Auth as Authentication
    participant DB as Database
    participant Export as PDF/Export Service

    Owner->>UI: Login
    UI->>API: Submit credentials
    API->>Auth: Validate owner
    Auth-->>API: Valid session
    API-->>UI: Session and permissions
    UI-->>Owner: Show global overview

    Owner->>UI: Select Lapak module
    UI->>API: Request Lapak dashboard
    API->>DB: Read Lapak batches, commissions, sales, expenses
    DB-->>API: Lapak data only
    API-->>UI: Lapak summary

    Owner->>UI: Save Lapak batch entry
    UI->>API: Submit commission / sourcing / sale / expense
    API->>API: Validate Lapak rules and calculate batch totals
    API->>DB: Save to Lapak data domain
    DB-->>API: Save confirmation
    API-->>UI: Updated batch summary

    Owner->>UI: Switch to Resto & Online
    UI->>API: Request Resto & Online dashboard
    API->>DB: Read Resto & Online sales, inventory, costs, payments
    DB-->>API: Resto & Online data only
    API-->>UI: Resto & Online summary

    Owner->>UI: Record stock receipt
    UI->>API: Submit supplier receipt and items
    API->>API: Validate receipt and costs
    API->>DB: Begin transaction
    API->>DB: Save receipt, stock lots, and stock movements
    API->>DB: Commit transaction
    DB-->>API: Updated stock
    API-->>UI: Receipt confirmation

    Owner->>UI: Issue restaurant invoice or online order
    UI->>API: Submit order and selected stock lots
    API->>DB: Validate stock availability
    DB-->>API: Available quantities
    API->>API: Calculate HPP, direct costs, and profit
    API->>DB: Begin transaction
    API->>DB: Save order, items, payments/receivable, and stock movements
    API->>DB: Commit transaction
    DB-->>API: Order confirmation
    API-->>UI: Updated invoice and stock

    Owner->>UI: Export invoice or report
    UI->>API: Request export
    API->>DB: Retrieve module-scoped data
    DB-->>API: Authorized report data
    API->>Export: Generate PDF or spreadsheet
    Export-->>UI: Export file
    UI-->>Owner: Download file
```

### 5.3 Architecture Rules

-   Every request must be authenticated.
-   Every business query must be scoped to its module.
-   Lapak APIs must not read or write Resto & Online stock.
-   Resto & Online APIs must not read or write Lapak batch records.
-   The global overview may read aggregate summaries from both modules
    but must not merge transaction records.
-   Financial calculations must be validated on the backend.
-   Stock receipt, sale deduction, and payment updates must use database
    transactions.
-   PDF generation failure must not undo a saved transaction.
-   Customer-facing invoice data must exclude internal HPP, supplier
    costs, direct costs, and profit.

------------------------------------------------------------------------

## 6. Database Schema

### 6.1 Entity Relationship Diagram

The schema separates Lapak and Resto & Online entities. The owner
account is shared, but transaction, stock, expense, and profit records
are module-specific.

``` mermaid
erDiagram
    ADMIN_USER {
        uuid id PK
        string username
        string password_hash
        datetime created_at
    }

    LAPAK_BATCH {
        uuid id PK
        string batch_number
        date start_date
        date end_date
        string status
        string notes
        datetime created_at
        datetime closed_at
    }

    LAPAK_PARTNER {
        uuid id PK
        string name
        string partner_type
        string phone
        decimal default_commission_rate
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
        string size_description
        decimal quantity
        string unit
        decimal unit_cost
        decimal total_cost
        decimal paid_amount
        decimal outstanding_amount
    }

    LAPAK_SALE {
        uuid id PK
        uuid batch_id FK
        date transaction_date
        decimal total_amount
        string notes
    }

    LAPAK_SALE_ITEM {
        uuid id PK
        uuid sale_id FK
        string product_name
        string size_description
        decimal quantity
        string unit
        decimal selling_price
        decimal subtotal
    }

    LAPAK_EXPENSE {
        uuid id PK
        uuid batch_id FK
        date expense_date
        string category
        decimal amount
        string description
    }

    LAPAK_PAYMENT {
        uuid id PK
        uuid sourcing_id FK
        date payment_date
        decimal amount
        string method
        string notes
    }

    RESTO_PRODUCT {
        uuid id PK
        string sku
        string name
        string category
        string unit
        decimal minimum_stock
        boolean is_active
    }

    RESTO_SUPPLIER {
        uuid id PK
        string name
        string contact_name
        string phone
        string address
        boolean is_active
    }

    RESTO_PURCHASE {
        uuid id PK
        uuid supplier_id FK
        date receipt_date
        decimal total_cost
        string reference
        string status
    }

    RESTO_PURCHASE_ITEM {
        uuid id PK
        uuid purchase_id FK
        uuid product_id FK
        decimal quantity
        decimal unit_cost
        decimal subtotal
    }

    RESTO_STOCK_LOT {
        uuid id PK
        uuid purchase_item_id FK
        uuid product_id FK
        decimal quantity_received
        decimal quantity_available
        decimal unit_cost_snapshot
        datetime created_at
    }

    RESTO_STOCK_MOVEMENT {
        uuid id PK
        uuid product_id FK
        uuid stock_lot_id FK
        string movement_type
        decimal quantity
        string reference_type
        uuid reference_id
        date movement_date
        string notes
    }

    RESTO_RESTAURANT {
        uuid id PK
        string name
        string contact_name
        string phone
        string address
        integer payment_term_days
        boolean is_active
    }

    RESTO_CUSTOMER_PRICE {
        uuid id PK
        uuid restaurant_id FK
        uuid product_id FK
        decimal selling_price
        date effective_from
        date effective_to
    }

    RESTO_ORDER {
        uuid id PK
        string order_type
        uuid restaurant_id FK
        string online_channel
        string customer_name
        date order_date
        string invoice_number
        string status
        decimal subtotal
        decimal discount
        decimal total
        decimal paid_amount
        decimal outstanding_amount
    }

    RESTO_ORDER_ITEM {
        uuid id PK
        uuid order_id FK
        uuid product_id FK
        uuid stock_lot_id FK
        decimal quantity
        decimal selling_price_snapshot
        decimal unit_cost_snapshot
        decimal subtotal
        decimal total_cost
        decimal profit
    }

    RESTO_DIRECT_COST {
        uuid id PK
        uuid order_id FK
        string category
        string description
        decimal amount
    }

    RESTO_PAYMENT {
        uuid id PK
        uuid order_id FK
        date payment_date
        decimal amount
        string method
        string reference
    }

    RESTO_EXPENSE {
        uuid id PK
        date expense_date
        string category
        decimal amount
        string description
    }

    ADMIN_USER ||--o{ LAPAK_BATCH : manages
    LAPAK_BATCH ||--o{ LAPAK_COMMISSION : contains
    LAPAK_PARTNER ||--o{ LAPAK_COMMISSION : provides
    LAPAK_BATCH ||--o{ LAPAK_SOURCING : contains
    LAPAK_PARTNER ||--o{ LAPAK_SOURCING : supplies
    LAPAK_BATCH ||--o{ LAPAK_SALE : contains
    LAPAK_SALE ||--|{ LAPAK_SALE_ITEM : includes
    LAPAK_BATCH ||--o{ LAPAK_EXPENSE : contains
    LAPAK_SOURCING ||--o{ LAPAK_PAYMENT : settled_by

    RESTO_SUPPLIER ||--o{ RESTO_PURCHASE : supplies
    RESTO_PURCHASE ||--|{ RESTO_PURCHASE_ITEM : contains
    RESTO_PRODUCT ||--o{ RESTO_PURCHASE_ITEM : purchased
    RESTO_PURCHASE_ITEM ||--o{ RESTO_STOCK_LOT : creates
    RESTO_PRODUCT ||--o{ RESTO_STOCK_LOT : has
    RESTO_PRODUCT ||--o{ RESTO_STOCK_MOVEMENT : moves
    RESTO_STOCK_LOT ||--o{ RESTO_STOCK_MOVEMENT : records
    RESTO_RESTAURANT ||--o{ RESTO_CUSTOMER_PRICE : has
    RESTO_PRODUCT ||--o{ RESTO_CUSTOMER_PRICE : priced
    RESTO_RESTAURANT ||--o{ RESTO_ORDER : places
    RESTO_ORDER ||--|{ RESTO_ORDER_ITEM : contains
    RESTO_PRODUCT ||--o{ RESTO_ORDER_ITEM : sold
    RESTO_STOCK_LOT ||--o{ RESTO_ORDER_ITEM : allocated
    RESTO_ORDER ||--o{ RESTO_DIRECT_COST : incurs
    RESTO_ORDER ||--o{ RESTO_PAYMENT : receives
```

### 6.2 Entity Explanation

  -----------------------------------------------------------------------
  Entity                              Purpose
  ----------------------------------- -----------------------------------
  `ADMIN_USER`                        Shared owner/admin authentication
                                      account.

  `LAPAK_BATCH`                       One Lapak operating and financial
                                      cycle, which may span multiple
                                      days.

  `LAPAK_PARTNER`                     Supplier, trader, or source
                                      market-stall record used by Lapak.

  `LAPAK_COMMISSION`                  Commission income recorded within a
                                      batch, either as a fixed amount or
                                      percentage calculation.

  `LAPAK_SOURCING`                    Regular supplier or bengkelan
                                      goods-taking cost recorded in a
                                      batch. It does not create stock.

  `LAPAK_SALE`                        One B2C sales event in a Lapak
                                      batch.

  `LAPAK_SALE_ITEM`                   Product, quantity, selling price,
                                      and subtotal for each Lapak sale
                                      line.

  `LAPAK_EXPENSE`                     Plastic, ice, cigarettes, service,
                                      transport, and other batch
                                      expenses.

  `LAPAK_PAYMENT`                     Payment history for Lapak
                                      sourcing/payables.

  `RESTO_PRODUCT`                     Product catalog for the Resto &
                                      Online module only.

  `RESTO_SUPPLIER`                    Suppliers for Resto & Online stock
                                      purchases.

  `RESTO_PURCHASE`                    Supplier purchase/stock receipt
                                      header.

  `RESTO_PURCHASE_ITEM`               Products, quantities, and purchase
                                      costs on a receipt.

  `RESTO_STOCK_LOT`                   Inventory cost layer created by a
                                      stock receipt.

  `RESTO_STOCK_MOVEMENT`              Stock receipt, sale deduction, and
                                      adjustment history.

  `RESTO_RESTAURANT`                  Restaurant customer records.

  `RESTO_CUSTOMER_PRICE`              Product-specific selling prices for
                                      a restaurant.

  `RESTO_ORDER`                       Restaurant invoice or individual
                                      online order.

  `RESTO_ORDER_ITEM`                  Order line, selected stock lot,
                                      selling-price snapshot, HPP, and
                                      profit.

  `RESTO_DIRECT_COST`                 Packaging, shipping, and other
                                      costs tied to a specific Resto &
                                      Online order.

  `RESTO_PAYMENT`                     Full or partial payments received
                                      for an order.

  `RESTO_EXPENSE`                     General operating expenses for
                                      Resto & Online, separate from Lapak
                                      expenses.
  -----------------------------------------------------------------------

### 6.3 Database Integrity Rules

-   Shared authentication does not imply shared financial or inventory
    tables.
-   Lapak tables must not contain stock lot IDs or inventory movement
    references.
-   Resto & Online stock tables must not reference Lapak batches or
    Lapak sourcing.
-   Use UUID primary keys or equivalent unique identifiers.
-   Use `DECIMAL` for currency and weight values, never floating-point
    types.
-   Use foreign keys and database transactions for related writes.
-   A Lapak commission must belong to a batch.
-   Lapak sourcing, sales, and expenses must belong to a batch.
-   A closed Lapak batch is read-only except through a controlled
    correction/reopen workflow.
-   A Resto & Online stock lot must originate from a Resto & Online
    purchase receipt.
-   Every Resto & Online order item must reference a valid product and
    selected stock lot.
-   Stock quantity must never become negative.
-   Historical price, cost, commission, and HPP snapshots must not
    change when master data changes.
-   A payment must reference exactly one valid parent transaction.
-   Use audit records for corrections to finalized financial records.

------------------------------------------------------------------------

## 7. Design & Technical Constraints

### 7.1 Visual and Navigation Design

The application must use a shared application shell with both a header
and sidebar.

**Header** - Application logo/name. - Module switcher: Lapak / Resto &
Online. - Current module label. - Account/profile menu. - Optional
notification indicator for important in-app alerts.

**Sidebar** - Persistent on desktop. - Navigation items change based on
the active module. - Collapsible to preserve workspace. - On mobile,
sidebar becomes a navigation drawer opened from the header.

**Visual direction** - Simple, minimal, clean, and business-oriented. -
Moderately rounded corners on cards, inputs, tables, buttons, and
navigation containers. - Avoid excessive decoration, gradients, or
unnecessary visual effects. - Use readable typography and clear
spacing. - Use neutral backgrounds and distinct but restrained module
accents. Lapak may use a green accent and Resto & Online a blue
accent. - The active module must be identifiable through text and
navigation state, not color alone. - Use consistent components across
both modules while keeping each module's data and workflow separate.

### 7.2 Interaction Rules

-   Use dedicated pages or inline forms for primary transaction entry.
-   Keep financial totals visible while entering data.
-   Use confirmation for batch closing, invoice issuance, stock
    adjustments, and transaction cancellation.
-   Show clear payment status and outstanding balances.
-   Display stock availability and selected stock lot on Resto & Online
    order forms.
-   Do not show stock widgets or stock navigation in Lapak.
-   Keep Lapak batch summaries focused on commissions, sourcing, sales,
    expenses, and profit.
-   Use responsive tables or card-based lists on small screens.

### 7.3 Performance Expectations

-   Dashboard initial load under 3 seconds under normal network
    conditions.
-   Standard transaction save under 2 seconds under normal conditions.
-   Stock availability validation under 1 second for typical MVP data
    volumes.
-   Standard report generation under 5 seconds.
-   Standard PDF invoice generation under 5 seconds.

### 7.4 Reliability and Data Integrity

-   Save related financial and inventory changes atomically.
-   A failed Resto & Online sale must not deduct stock partially.
-   A failed Lapak batch save must not leave only some of its related
    records committed.
-   Protect against duplicate form submissions.
-   Keep transaction snapshots for historical calculations.
-   Provide regular database backups and a tested restore procedure.
-   Do not permanently delete finalized financial records without an
    explicit audited process.

### 7.5 Failure Scenarios and Recovery

  -----------------------------------------------------------------------
  Scenario                            Required behavior
  ----------------------------------- -----------------------------------
  Login failure                       Show a clear error and allow retry;
                                      apply rate limiting.

  Network interruption during save    Show that the save result is
                                      unknown until checked; refresh
                                      transaction status before retrying.

  Duplicate form submission           Use idempotency protection to avoid
                                      duplicate transactions.

  Lapak batch save failure            Roll back all related batch entry
                                      changes and retain form data where
                                      possible.

  Attempt to edit a closed batch      Block the change and explain the
                                      controlled reopen/correction
                                      process.

  Invalid commission rate or amount   Show field-level validation and
                                      prevent save.

  Resto stock receipt failure         Do not create a partial stock lot
                                      or movement.

  Insufficient Resto stock            Reject the sale and show available
                                      quantity.

  Stock adjustment error              Roll back the adjustment and retain
                                      the previous stock balance.

  Payment exceeds outstanding balance Reject or require an explicit
                                      correction workflow.

  Payment save failure                Do not update the balance; allow
                                      safe retry.

  Invoice PDF generation failure      Keep the saved invoice and allow
                                      PDF regeneration.

  Report export failure               Show an error and allow retry using
                                      the same filters.

  Master product or supplier          Preserve historical transactions
  deactivated                         and prevent use in new transactions
                                      where applicable.

  Historical master price changes     Keep saved transaction snapshots
                                      unchanged.
  -----------------------------------------------------------------------

### 7.6 Security

-   HTTPS is required.
-   Passwords must be securely hashed.
-   All business routes and APIs require authentication.
-   Validate all financial and inventory rules on the backend.
-   Do not expose privileged database keys in browser code.
-   Scope queries and exports to the correct module.
-   Customer-facing PDFs must not expose purchase costs, HPP, supplier
    details, direct costs, or profit.
-   Keep an audit trail for important financial and stock corrections.

### 7.7 MVP Acceptance Criteria

The MVP is ready for acceptance testing when:

1.  One owner/admin can log in and access both modules.
2.  The global header and sidebar work together, and sidebar navigation
    changes with the active module.
3.  Lapak batches can be created, updated, reviewed, and closed.
4.  Lapak supports commission entries, supplier/bengkelan sourcing, B2C
    sales, and batch expenses.
5.  Lapak calculates provisional and final batch profit without creating
    inventory or stock balances.
6.  Lapak daily, monthly, and yearly reports work independently.
7.  Resto & Online products, suppliers, restaurants, and prices can be
    managed.
8.  Resto & Online supplier receipts create stock lots and update
    available stock.
9.  Resto & Online sales reduce the manually selected stock lots and
    reject insufficient stock.
10. Restaurant invoices and individual online orders can be created.
11. Online daily summaries are aggregated from individual orders without
    duplicating revenue.
12. HPP, direct costs, payments, receivables, and profit are calculated
    correctly for Resto & Online.
13. Customer-facing PDFs exclude internal financial information.
14. Lapak and Resto & Online expenses, stock, and profit remain
    separate.
15. The global overview can display separate module summaries and an
    optional combined high-level profit figure.
16. Failed transactions do not leave partial stock or financial updates.

### 7.8 Explicit MVP Assumptions

-   Lapak does not require stock management. Quantity and weight may
    appear on sourcing and sales records, but no stock-on-hand balance
    is maintained.
-   A Lapak batch groups one operating cycle and may span multiple days.
-   Lapak commission can be entered as a fixed amount or calculated
    using a saved percentage.
-   Lapak sourcing includes regular supplier and bengkelan records;
    these are financial records and do not create stock.
-   Lapak B2C sales are recorded within a batch.
-   Resto & Online uses complete inventory management, including
    receipts, stock lots, stock movements, deductions, and adjustments.
-   Resto & Online stock lot selection is manual for each sale item.
-   Online sales are recorded per order. Daily online summaries are
    derived automatically from those orders.
-   The MVP has one owner/admin account and no staff roles.
-   No offline mode, external payment gateway, WhatsApp API, or
    automatic bank reconciliation is required.
-   Any additional cross-module transfer or shared stock operation is
    outside the MVP and must not be assumed.
