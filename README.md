# Restaurant Management System (RMS)
## Production-Ready Full-Stack Web Application

An enterprise-grade, centralized restaurant operations and point-of-sale (POS) management platform built with **Next.js 14 (App Router)**, **TypeScript**, **Tailwind CSS**, **Prisma ORM**, **Zod**, and **Recharts**.

---

## 🌟 Key Features

1. **Authentication & Role-Based Access Control (RBAC)**:
   - Secure password hashing with `bcryptjs`.
   - Signed JWT session management with HTTP-only cookies (`rms_session`).
   - Two operational roles:
     - **ADMIN**: Complete access to catalog, categories, dining tables, orders, billing, payments, financial reports, settings, and staff accounts.
     - **STAFF**: Access to front-of-house operations, dining tables, order creation wizard, billing, and payments.

2. **Operations Dashboard**:
   - Dynamic real-time statistics directly calculated from the database: Total Revenue, Today's Revenue, Total Orders, Pending/Preparing/Served/Completed/Cancelled count, Available/Occupied/Reserved tables.
   - Interactive Recharts area chart for daily revenue trends with 7-day and 30-day filters.
   - Order pipeline status distribution donut chart.
   - Top 5 popular menu items ranked by portions sold and revenue generated.
   - Real-time recent orders table with direct link to view and print bills.

3. **Menu & Catalog Management**:
   - Complete CRUD for menu items with high-resolution images, descriptions, prices, and categories.
   - Instant in-place stock availability toggle (In Stock / Out of Stock). Unavailable items are prevented from new orders.
   - **Historical Price Snapshotting**: Unit prices are permanently captured at order creation so future menu price updates never alter historical bills.
   - Search by item name/description and category filtering.

4. **Category Management**:
   - Culinary category classification with item counts.
   - Safe deletion validation preventing accidental deletion if associated menu items exist.

5. **Dining Table Management & Floor Plan**:
   - Visual floor plan with real-time status color coding: **Available** (Green), **Occupied** (Amber), and **Reserved** (Purple).
   - Shows seating capacity, active order reference, customer name, and current total.
   - Direct "+ Seat & Order" action for available tables.
   - Concurrency protection: Prevents conflicting active orders on the same table. Automatically releases tables to **Available** upon order completion or cancellation.

6. **Order Management & 10-Step Creation Workflow**:
   - Guided workflow: Table Selection &rarr; Guest Selection / On-the-fly Guest Registration &rarr; Menu Selection with Quantity Spinners &rarr; Live Subtotal, Tax, and Total Breakdown &rarr; Confirm &amp; Save Order &rarr; Table marks Occupied automatically in an atomic database transaction.
   - Full lifecycle management: `PENDING` &rarr; `PREPARING` &rarr; `SERVED` &rarr; `COMPLETED` / `CANCELLED`.
   - Order cancellation verification (prevents cancellation of orders with processed payments).

7. **Billing & Invoicing System**:
   - Configurable restaurant sales tax rate (default 5.0%, customizable in Settings).
   - Decimal-safe monetary calculations to prevent floating-point precision errors.
   - Professional branded bill layout including restaurant name, address, phone, email, tax breakdown, itemized quantities, server name, and payment status.
   - Browser and POS print layout support (`window.print()`) with clean CSS print media rules.

8. **Payment Management & Ledger**:
   - Supported payment methods: **Cash**, **Card**, and **UPI**.
   - Tracks paid amount, balance due, and updates order status to `COMPLETED` when balance reaches zero.
   - Duplicate payment prevention and transaction reference tracking.
   - Printable individual transaction receipts.

9. **Reports & Analytics**:
   - Tabbed reports: **Daily Sales Report**, **Order History Report**, **Customer Spending Report**, **Popular Menu Items Report**, and **Payment Ledger**.
   - Date range filtering (Start Date &rarr; End Date), status filtering, and payment method filtering.
   - **CSV Export**: Instant download of filtered report data in standard CSV format.
   - **Print / PDF**: Clean printable invoice and ledger layouts.

10. **Restaurant Settings**:
    - Manage Restaurant Name, Tagline, Address, Phone, Email, Currency symbol, Standard Tax Rate (%), Receipt Footer, and Timezone.
    - Live receipt header preview widget.

---

## 🛠️ Technology Stack

| Layer | Technology |
|---|---|
| **Framework** | Next.js 14 (App Router) |
| **Language** | TypeScript (Strict mode) |
| **Styling** | Tailwind CSS with custom theme |
| **Icons** | Lucide React |
| **Charts** | Recharts |
| **Validation** | Zod (Client-side and Server-side) |
| **ORM** | Prisma ORM |
| **Database** | SQLite (Local Dev) / PostgreSQL (Production) |
| **Authentication** | Bcrypt.js + JWT + HTTP-only Cookies |

---

## 🚀 Getting Started

### 1. Prerequisites
- Node.js version 18+ or 20+
- npm version 9+

### 2. Environment Configuration
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

Your `.env` file defaults to local SQLite development:
```env
DATABASE_URL="file:./dev.db"
JWT_SECRET="replace-with-a-unique-random-secret-at-least-32-characters"
SESSION_COOKIE_NAME="rms_session"
NODE_ENV="development"
PORT=3000
```

### 3. Database Push & Client Generation
Synchronize the relational database schema:
```bash
npx prisma db push
```

### 4. Seed Demonstration Data
Seed default restaurant settings, admin and staff accounts, tables, categories, menu items, customers, orders, and payments:
```bash
npm run seed
```

### 5. Start the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🔑 Default Credentials

| Role | Email | Password | Permissions |
|---|---|---|---|
| **Admin** | `admin@restaurant.com` | `Admin@1234` | Full access (Menu, Tables, Orders, Billing, Payments, Reports, Staff, Settings) |
| **Staff** | `staff@restaurant.com` | `Staff@1234` | Front-of-house operations (Orders, Tables, Billing, Payments, Customers) |

*(Quick-login demo buttons are available on the login screen for instant testing).*

---

## 🧪 Automated Testing

Execute the automated test suite verifying billing calculations, floating-point precision, authentication, and database constraints:
```bash
npm test
```

---

## 📦 Production Build

```bash
npm run build
npm start
```

---

## 🌐 Deploying to Production (Vercel & PostgreSQL)

1. Provision a PostgreSQL database on **Neon**, **Supabase**, or another managed provider.
2. Change the datasource in `prisma/schema.prisma` to PostgreSQL:
   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```
3. Set these environment variables in Vercel:
   - `DATABASE_URL`: your provider's PostgreSQL connection string.
   - `JWT_SECRET`: a unique random value of at least 32 characters. Generate one with `openssl rand -base64 48`. Never use the example placeholder or commit the real secret.
   - `SESSION_COOKIE_NAME`: `rms_session`.
4. Apply the Prisma schema to the **same production database** using a secure deployment environment:
   ```bash
   npx prisma db push
   ```
5. Create a real application user in the production database. The local demo credentials are not automatically provisioned in production. Do not expose the demo seed passwords on a public deployment.
6. Redeploy after setting the Vercel environment variables. Set the variables for every environment (Production/Preview/Development) that you intend to use.
7. Open the deployed login page and verify both `POST /api/auth/login` and `GET /api/auth/me` in the browser Network panel. If either returns 500, inspect the Vercel Function Logs for the server-side error.

**Database note:** This repository's checked-in Prisma schema currently uses SQLite for local development. Merely setting a PostgreSQL `DATABASE_URL` is not enough; the Prisma datasource provider must also be switched to `postgresql` and the schema applied to that database.
