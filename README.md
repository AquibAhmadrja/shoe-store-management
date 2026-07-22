# Shoe Store Management System

A full-stack Point-of-Sale, Inventory, and GST Invoicing system built for a real
footwear retail business with 10,000+ products, currently run entirely on
manual billing and paper stock records. This project digitizes that workflow
end-to-end: barcode-based billing, automatic stock tracking, GST-compliant
invoices, role-based staff access, and owner-facing analytics — using only
free and open-source technology.

> **Status:** actively developed, feature-complete for daily single-store use.
> See [What's not built yet](#whats-not-built-yet) for the honest gaps.

---

## Why this exists

The store this was built for had no centralized product database, no
real-time stock visibility, and no way to tell which shoes were actually
selling. Prices were memorized by staff and negotiated at the counter. This
system replaces that with:

- One barcode scan → correct price, every time, no negotiation
- Stock that updates itself the moment something is sold or received
- A GST invoice printed in seconds, not written by hand
- An owner who can see today's sales, low stock, and supplier debts without
  asking anyone

---

## Who can do what

Three roles, enforced on both the API and the UI:

| | Owner | Manager | Cashier |
|---|---|---|---|
| Bill customers (POS) | ✅ | ✅ | ✅ |
| Search / scan products | ✅ | ✅ | ✅ |
| Add products & stock (purchase orders) | ✅ | ✅ | ❌ |
| Change selling price | ✅ | ❌ | ❌ |
| Approve over-limit discounts | ✅ | ✅ | ❌ |
| Delete a product | ✅ | ❌ | ❌ |
| Manage brands / categories / suppliers | ✅ | add only | ❌ |
| View dashboard & reports | ✅ | ✅ | ❌ |
| Create/deactivate employee accounts | ✅ | ❌ | ❌ |
| Record a supplier payment | ✅ | ❌ | ❌ |

This mirrors the store's actual permission structure, not a generic
admin/user split.

---

## Features

**Authentication & Access**
- JWT access tokens + rotating refresh tokens, bcrypt password hashing
- Role-based access control (Owner / Manager / Cashier) on every API route
- Owner-managed employee accounts — create, deactivate, reset password —
  with safeguards so the last active Owner can never be locked out

**Point of Sale (`/pos`)**
- Barcode scan input (works with any USB/keyboard-emulating scanner)
- Live cart with per-line quantity and discount
- Discount guardrail: each product has a pre-authorized max discount %;
  exceeding it requires a Manager/Owner to explicitly tick an override
- Customer capture by phone (auto-creates/updates a customer record, tracks
  total spend and loyalty points)
- Multiple payment modes: Cash, UPI, Debit Card, Credit Card, Mixed
- One-click GST invoice generation as a real PDF, in three print-ready
  formats: 58mm thermal, 80mm thermal, and A4

**Inventory & Catalog (`/products`)**
- Full product record: brand, category, model, gender, size, color,
  material, purchase/selling price, GST %, max discount %, supplier, rack/
  shelf/box location, quantity, low-stock threshold, image
- Barcode handling: paste a manufacturer barcode if the box already has one,
  or leave it blank to auto-generate a Code128 barcode (with a printable/
  downloadable PNG)
- Inline brand/category/supplier creation and deletion (delete is blocked
  with a clear message if anything still references it)
- Soft-delete for incorrectly added products — instantly removed from POS
  and inventory without breaking historical invoices that reference it

**Purchase Orders / Stock-In (`/purchases`)**
- Record new stock arriving from a supplier: pick products, quantity, unit
  cost, and how much was paid up front
- Stock quantity increments immediately; a stock movement is logged for
  audit history
- Tracks each supplier's outstanding balance automatically, with a
  dedicated "record a payment" flow

**Dashboard (`/dashboard`)**
- Today's and this month's sales, inventory value (cost & retail), low
  stock count, purchase bills pending payment
- Sales trend chart and payment-mode distribution chart (Recharts)
- Top sellers this month, low-stock list, recent bills

**Reports (`/reports`)**
- Sales (daily / weekly / monthly / yearly), GST collected by rate,
  purchases & outstanding-to-suppliers, profit & margin, damaged/returned
  stock loss, current inventory valuation, dead stock (no sale in N days),
  top/least selling products, sales by employee, sales by payment mode

**Notifications**
- A live notification bell (Owner/Manager) computed from real data, no
  separate table to keep in sync: out-of-stock, low-stock, new stock
  arrived, and today's running sales total — polling every 60 seconds

**Security & Engineering**
- Helmet, CORS, rate limiting (stricter on auth routes), Zod input
  validation, centralized error handling, Winston logging
- Every dollar-figure calculation (discount → GST → total) happens inside
  a single DB transaction per checkout/purchase, so stock and money can't
  drift apart under concurrent use

---

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | Next.js 15, React 19, TypeScript, Tailwind CSS, Recharts, lucide-react |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL, via Prisma ORM |
| Auth | JWT + bcrypt |
| Barcodes | bwip-js (Code128) |
| PDF invoices | PDFKit |
| Validation | Zod |
| Logging | Winston |

Everything above is free/open-source — no paid services required to run
this.

---

## Project structure

```
shoe-store-management/
├── client/                  Next.js frontend
│   └── src/
│       ├── app/             one folder per route (pos, products, purchases,
│       │                    dashboard, reports, users, login)
│       ├── components/      shared UI (Nav, PasswordInput)
│       └── lib/             API client (axios, auto token refresh)
├── server/                  Express backend
│   └── src/
│       ├── controllers/     request handling + validation
│       ├── services/        business logic (transactions live here)
│       ├── routes/          one file per resource, RBAC applied per route
│       ├── middleware/      auth, RBAC, error handling
│       └── config/          Prisma client, logger
├── prisma/
│   ├── schema.prisma        full data model
│   └── seed.ts               creates the first Owner login + starter brands/categories
└── docker-compose.yml        optional — Postgres + server + client
```

---

## Getting started

You do **not** need Docker. A local PostgreSQL install works exactly the
same way and uses less disk space — pick whichever you prefer.

### 1. Prerequisites
- Node.js 20 LTS
- PostgreSQL 16 (local install, or via Docker)

### 2. Database
Using a local Postgres install:
```sql
CREATE DATABASE shoe_store;
CREATE USER shoe_admin WITH PASSWORD 'yourpassword';
GRANT ALL PRIVILEGES ON DATABASE shoe_store TO shoe_admin;
```
Or with Docker instead: `docker compose up -d postgres`

### 3. Server
```bash
cd server
cp .env.example .env
# edit .env: set DATABASE_URL to match your Postgres, and set
# JWT_ACCESS_SECRET / JWT_REFRESH_SECRET to long random strings
npm install
npx prisma migrate dev --name init
npm run seed      # creates owner@shoestore.local / ChangeMe123!
npm run dev       # http://localhost:4000
```

### 4. Client
```bash
cd client
npm install
npm run dev       # http://localhost:3000
```

### 5. First login
```
email:    owner@shoestore.local
password: ChangeMe123!
```
Change this immediately, and use **Employees** in the nav (Owner only) to
create real Manager/Cashier accounts.

---

## Typical first-run walkthrough

1. Log in as Owner
2. **Products** → add a Brand/Category inline, then add your first product
   (leave Barcode blank to auto-generate one)
3. **POS** → scan/type that barcode, checkout, print the invoice — confirms
   the whole billing pipeline works
4. **Purchases** → record a stock-in from a supplier
5. **Dashboard** / **Reports** → now populated with real numbers
6. **Employees** → create a Cashier account, log in as them, confirm they
   only see POS

---

## What's not built yet

Being upfront about the current gaps:

- **Profit/margin figures use each product's *current* purchase price** as
  a stand-in for cost-at-time-of-sale, since invoice line items don't
  snapshot historical cost. For audit-grade margins, add a
  `costPriceAtSale` column to `InvoiceItem` and populate it at checkout.
- **No email/SMS/push delivery** — notifications are in-app only (the bell
  icon). Nothing alerts you when the app is closed; that requires a
  delivery service, most of which aren't free.
- **No customer management screen** — customers are created automatically
  during checkout (by phone number) but there's no page to browse/edit them
  directly yet.
- **No API documentation (Swagger/OpenAPI)** and **no automated test
  suite** (Jest/Supertest) yet.
- **Not load-tested** at the target scale of 10,000+ products — works
  correctly at moderate volume, but pagination/search performance at full
  scale hasn't been profiled.
- **Multi-branch support, offline sync, e-commerce integration,
  AI demand forecasting** — mentioned as future goals in the original spec,
  not started.

---

## License

Add whichever license you intend to publish this under (MIT is a common
default for a project like this) — none is specified yet.