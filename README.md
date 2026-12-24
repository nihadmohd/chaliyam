# Chaliyam — Hyper-Local Full-Stack Platform

Comprehensive hyper-local digital ecosystem for **Chaliyam, Kozhikode, Kerala** (`https://chaliyam.vercel.app`).

## Modules Included
- **Offline-First Multi-Tenant POS (`/pos`):** Keyboard-driven (`F1` Scan, `F2` Scale, `F4` Hold, `F8` Resume, `F9` Checkout), barcode scan + printable SVG Code barcode labels, Web Serial weighing scale + simulator, Cash/UPI/Card/Loyalty split payments, Hold Bill, batch expiry & reorder alerts, supplier ITC ledger, configurable BOGO/Combo/Festival offers, GSTR-1/GSTR-3B & P&L reports, downloadable PDF tax invoices (`jsPDF`), WhatsApp/SMS share links, and IndexedDB Outbox sync with idempotency keys (`client_sale_id + tenant_id`).
- **Directory (`/directory`, `/directory/[slug]`):** All 76 verified Chaliyam locations (including the 5 Bunk Shop hub points), Google Maps pins & embeds, JSON-LD `LocalBusiness`, `pending_review` creation workflow, and **Photo Upload Email Fallback** (`intobusyness@gmail.com` with auto-generated subject line).
- **Marketplace (`/marketplace`), Jobs (`/jobs`), Rentals (`/rentals`):** Direct P2P/B2C deals, local jobs (`full_time | part_time | online | offline | wfh`), vehicle & male/female driver rentals (`vehicle_only | driver_only | both`) with **zero online payment gateways** (COD/Direct Deal).
- **Transport (`/transport`) & Tourism (`/tourism`):** KSRTC, Govt/Private bus, Jankar boat ferry, Jetty, Auto Stand & Taxi timetables (no hardcoded fares) + Pulimuttu, Hortus Malabaricus, food & stay guides.
- **Communities (`/community`) & People (`/people`):** Clubs, Kudumbashree, parties, member directories, events, prominent figures highlighted grid, and freelance service showcase.
- **Security & Auth (`/auth`):** Strict **25 whitelisted email domains**, salted `scrypt` password hashing, HttpOnly signed JWT (`jose`), **zero OTP login** (manual Admin approval workflow), rate limiting, and RBAC (`SUPER_ADMIN`, `ADMIN`, `MANAGER`, `CASHIER`, `VERIFIED_USER`, `STANDARD_USER`).
- **Super Admin Control Panel (`/admin`):** Moderation queues, role overrides, auto-delete expired pending records purge, customizable subscription plans + **1-click 100% Free Platform toggle**, live announcements, global SEO/NAP settings, Recharts analytics, audit logs, and **1-click JSON / CSV / SQL database backups**.
- **SEO / AEO / GEO / MEO / VSEO:** Dynamic metadata, Open Graph tags, `sitemap.xml` (all 76+ dynamic routes), `robots.txt` (allowing AI crawlers), PWA `manifest.webmanifest`, JSON-LD (`WebSite`, `Organization`, `LocalBusiness`, `FAQPage`), and `/faq`.

## Local Zero-Config Run
```bash
npm install
npm run dev
```
On first boot without `DATABASE_URL`, the app initializes a persistent SQLite database at `./data/chaliyam.db` (via Node 24 built-in `node:sqlite`) and seeds all 76 Chaliyam places, tenants, POS catalog, GST sample sales, and dev accounts.

### Dev Bootstrap Accounts
- **Super Admin:** `intobusyness@gmail.com` / `ChangeMe@Chaliyam2026`
- **POS Manager (Beevis Supermarket):** `manager.beevis@gmail.com` / `Chaliyam@POS2026`
- **POS Cashier:** `cashier.beevis@outlook.com` / `Chaliyam@POS2026`

## Production PostgreSQL Deployment (Vercel + Neon/Supabase)
When `DATABASE_URL` is set, the runtime automatically switches from local `node:sqlite` (`./data/chaliyam.db`) to **PostgreSQL via Prisma Client (`@prisma/client`)**, auto-bootstraps starter data on cold start if empty, and stores Admin uploaded images in `MediaAsset.contentBase64` so `/api/uploads/[filename]` works persistently on serverless platforms like Vercel.

1. Copy `.env.example` to `.env` (for local Postgres tests) or configure Vercel Project Environment Variables:
   - `DATABASE_URL` (Neon / PostgreSQL pooled connection string — never commit secrets to Git)
   - `JWT_SECRET` (minimum 32 random bytes, e.g. `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
   - `NEXT_PUBLIC_SITE_URL=https://chaliyam.vercel.app`
   - `SEED_ADMIN_EMAIL` & `SEED_ADMIN_PASSWORD`
2. Push Prisma schema and seed:
```bash
npm run db:generate
npm run db:push
npm run db:seed
```
3. Build & start:
```bash
npm run build
npm start
```
