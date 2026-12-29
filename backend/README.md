# Sridi — Real Estate Management System

**Sridi Real Estate Management System** is a full-stack property marketplace and listing management platform built for Nepal as a TU BCA final-year project. It connects buyers and sellers directly while giving administrators full control over listing approvals, featured properties, categories, amenities, user suspensions, report moderation and platform settings.

> **Legal disclaimer:** Sridi is a property discovery and listing management platform. Administrative approval of a listing publishes it on Sridi for discovery only — it **does not** verify legal land/house ownership, title deeds (lalpurja), or replace official government land registration and transfer procedures.

---

## Key Features

### Public Marketplace
- **Sridi branding**: clean typographic `SRIDI` wordmark, white/neutral surfaces, deep green primary palette with subtle gold accents (no image logo dependency).
- Home page with featured and recent listings, category highlights, area-unit help and legal notice.
- Property search and filtering (`/properties`, `/houses`, `/lands`, `/search`) by keyword, category slug/type, province, district, municipality, price range, area range (normalized to sq. ft.), bedrooms, bathrooms, furnishing, parking, road access and listing date, with sorting and pagination.
- Property detail page (`/properties/[slug]`) with image gallery, house/land specifications, amenities, seller contact card, inquiry/report actions and related listings.
- Public pages: About, Contact, FAQ, Terms & Conditions, Privacy Policy, custom branded 404.
- Only `APPROVED`, `RESERVED` and `SOLD` listings are visible publicly; drafts, pending and rejected listings remain private to their seller and administrators.

### Buyer Dashboard (`/dashboard/buyer`)
- Overview statistics with clickable cards: saved properties, total/active inquiries, unread messages and unread notifications.
- Favorites (save/unsave listings), Compare (side-by-side price, area in sq. ft. and original units, specifications), Recently Viewed (browser localStorage history).
- Inquiries list with live status (`OPEN`, `RESPONDED`, `CLOSED`), unread badges, seller phone links and Close/Reopen actions.
- Two-way chat inbox (`/dashboard/buyer/messages`) with Socket.IO realtime delivery, read receipts (`Sent`/`Read`), deep links (`?conversation=<id>`), mobile-friendly thread view, and Close/Reopen controls.
- Notifications panel with per-type icons, unread highlight, "Open" deep links and mark-one / mark-all read; live unread badges in header and sidebar.
- Settings page (`/dashboard/buyer/settings`) with profile editing, avatar upload/remove, password change and **My reports** tracking (status + admin remarks).

### Seller Dashboard (`/dashboard/seller`)
- Overview statistics and listing status breakdown, plus open inquiries, unread messages, unread notifications and total listing views.
- My Properties with status filters, edit, image upload/reorder/delete, submit for approval, mark `RESERVED`/`SOLD`, move back to `DRAFT`, and soft-delete.
- Add Property (`/dashboard/seller/new`) with React Hook Form + Zod client validation, image upload (up to 10 JPEG/PNG/WebP/AVIF files, max 5 MB each), Nepalese area units (Ropani, Aana, Paisa, Daam, Bigha, Kattha, Dhur, sq. ft., sq. m.), house or land specific detail fields and amenities.
- Inquiries management (view buyer phone/email, unread counts, set `OPEN`/`RESPONDED`/`CLOSED`), realtime Messages inbox, Notifications, and Account Settings with **My reports**.

### Admin Dashboard (`/dashboard/admin`)
- Platform statistics, listing status distribution bars, approval queue snapshot and recent admin activity.
- **Users**: search/filter by role, suspend (with reason, revokes refresh tokens) and reactivate accounts; administrators cannot suspend themselves or other admins.
- **Properties**: view all non-deleted listings across statuses and filter by title, municipality, district or seller.
- **Approvals**: review pending queue with full details and photos; approve (optional remarks) or reject (remarks mandatory); seller notified immediately (database + realtime socket + toast).
- **Featured Listings**: feature/unfeature approved properties.
- **Categories & Amenities**: full CRUD with auto-generated unique slugs, active/inactive visibility (`?all=true` shows inactive rows to admins); categories linked to **any** listing (including archived ones) cannot be deleted — deactivate them instead. Slugs are never changed by rename.
- **Reports**: review user reports (`REVIEWED`, `DISMISSED`, `ACTION_TAKEN`) with remarks, receive realtime `REPORT_RECEIVED` alerts and notify reporters on resolution.
- **Inquiries**: read-only platform-wide inquiry oversight.
- **Activity Logs**: paginated immutable audit trail of administrative actions.
- **Platform Settings**: site name, contact email/phone, office address, legal disclaimer and custom key/value settings (validated; safe public subset exposed via `/settings/public`).

---

## End-to-End Inquiry, Chat, Notification & Report Flows

### One inquiry thread per buyer per property
- Only signed-in **buyers** can start inquiries (`POST /inquiries` → `401` if signed out, `403` for sellers/admins).
- **First inquiry** on a listing creates the `Inquiry` (`OPEN`), its 1:1 `Conversation`, the first chat `Message`, and a `NEW_INQUIRY` notification for the seller in one transaction → `201` with `isExisting: false`.
- **Follow-up inquiry** from the property page for the same listing **reuses the same thread** instead of creating duplicates (`@@unique([propertyId, buyerId])`) → `200` with `isExisting: true`, appends a `Message`, sets status back to `OPEN`, and notifies the seller. Concurrent double-submits are handled safely via the unique constraint.
- The seller is notified in real time (`notification:new`, `message:new`, `inquiry:update`, `conversation:update`) **without needing to have the chat open**, and receives a toast with an **Open** action linking to `/dashboard/seller/messages?conversation=<id>`.

### Replying, read receipts and closing/reopening
- Sending a chat message (`POST /conversations/:id/messages`) by the seller moves the inquiry to `RESPONDED`; a buyer reply moves it to `OPEN`. Both sides receive `message:new`, `inquiry:update`, `conversation:update` and the recipient gets a `NEW_MESSAGE` notification with a `?conversation=<id>` deep link.
- `POST /conversations/:id/read` marks the other participant's messages as read, returns `{ conversationId, markedRead }` and broadcasts `messages:read` so the sender's "Sent" ticks become "Read" live.
- **Status permissions** (`PATCH /inquiries/:id/status`):
  - Seller of the listing or `ADMIN`: `OPEN`, `RESPONDED`, `CLOSED`.
  - Owning buyer: `OPEN` or `CLOSED` only (setting `RESPONDED` returns `400`).
  - Non-participants: `403`.
- **Closing blocks messaging**: while `CLOSED`, both `POST /conversations/:id/messages` and `POST /inquiries` return `400`, and the inbox shows a closed banner with a **Reopen** button instead of the message composer. Reopening (`OPEN`) notifies the other participant with a `SYSTEM` notification and re-enables chat.

### Listing reports and admin moderation
- Any signed-in non-owner can report a public listing (`POST /reports`): own listing → `400`; an already `PENDING` report by the same user on that listing → `409`.
- Creating a report notifies all active admins in real time (`REPORT_RECEIVED`, link `/dashboard/admin/reports`).
- Admin review (`PATCH /admin/reports/:id`) updates status (`REVIEWED`, `DISMISSED`, `ACTION_TAKEN`) + `adminRemark` and sends `REPORT_RESOLVED` to the reporter (linking to `/dashboard/buyer/settings` or `/dashboard/seller/settings`, where **My reports** also displays the remark).

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, shadcn/ui (Radix primitives), Lucide icons |
| Client state & forms | TanStack Query v5, React Hook Form, Zod, Axios (`withCredentials` + auto refresh on 401), Sonner toasts |
| Backend | Node.js 22, Express 4, TypeScript |
| Database & ORM | MySQL 8 (or MariaDB 10.5+), Prisma ORM 6 (migrations + seed) |
| Auth & security | JWT in HTTP-only cookies (`sridi_access`, `sridi_refresh`), refresh rotation, bcryptjs (cost 12), Helmet, CORS allowlist, express-rate-limit, Zod validation, script-tag sanitization |
| Uploads & realtime | Multer disk storage with MIME/extension checks, Socket.IO (`/api` server instance, cookie-authenticated) for live message events, Nodemailer for password reset emails |
| Testing | Vitest, Supertest, PowerShell/Node smoke script (`scripts/smoke-test.mjs`) |

---

## Project Structure

```text
Sridi-Real-Estate/
├── backend/                     # Express + TypeScript + Prisma API
│   ├── prisma/
│   │   ├── migrations/          # SQL migrations (init + unique property/buyer inquiry thread)
│   │   ├── schema.prisma        # Normalized relational schema (20 models)
│   │   └── seed.ts              # Idempotent demo seed (14 properties, 5 users, settings)
│   ├── src/
│   │   ├── config/              # env validation (Zod), Prisma client, Socket.IO
│   │   ├── controllers/         # auth, user, property, interaction, admin controllers
│   │   ├── middleware/          # auth/RBAC, validation, security (rate limits), upload, error handler
│   │   ├── routes/              # Modular routers mounted under /api/v1
│   │   ├── services/            # Business logic (auth, tokens, email, property, audit)
│   │   ├── utils/               # Area unit conversions, errors/slugify, response envelopes
│   │   ├── validators/          # Zod request schemas
│   │   ├── app.ts               # Express app factory
│   │   └── server.ts            # HTTP server + Socket.IO bootstrap
│   ├── tests/                   # Unit, integration & realtime Socket.IO tests
│   ├── scripts/
│   │   └── smoke-test.mjs        # Live smoke check (`npm run test:smoke` from inside backend/)
│   ├── docs/                    # Project documentation & Postman files (moved inside backend)
│   │   ├── ARCHITECTURE.md      # TU BCA architecture, DFDs, use-case, ER, state & sequence diagrams
│   │   ├── API.md               # Complete /api/v1 endpoint reference
│   │   ├── TESTING.md           # Unit, integration, workflow, smoke & manual test cases
│   │   └── postman/
│   │       ├── Sridi.postman_collection.json
│   │       └── Sridi.postman_environment.json
│   ├── uploads/                 # Uploaded images (seed-*.jpg retained for demo listings)
│   └── vitest.config.ts         # Test config pointing at isolated `sridi_test` DB
└── frontend/                    # Next.js App Router frontend
    ├── public/images/           # Static placeholder imagery
    ├── src/
    │   ├── app/                 # Routes (public pages, auth pages, property pages, 3 role dashboards)
    │   ├── components/          # Shared UI, messages-inbox, notifications-panel, my-reports-panel, admin panels
    │   └── lib/                 # Axios client, auth context, realtime (Socket.IO bridge), types & formatters
    └── next.config.ts
```

> The project root contains only the `backend/` and `frontend/` folders (plus hidden `.git` for version history). Run and manage each app independently from its own folder.

---

## Demo Accounts (after seeding)

All demo accounts are clearly marked `(DEMO)` in the database.

| Role | Email | Password | Workspace |
|---|---|---|---|
| Administrator | `admin@sridi.example` | `Admin@123` | `http://localhost:3000/dashboard/admin` |
| Seller 1 | `seller@sridi.example` | `Seller@123` | `http://localhost:3000/dashboard/seller` |
| Seller 2 | `seller2@sridi.example` | `Seller@123` | `http://localhost:3000/dashboard/seller` |
| Buyer 1 | `buyer@sridi.example` | `Buyer@123` | `http://localhost:3000/dashboard/buyer` |
| Buyer 2 | `buyer2@sridi.example` | `Buyer@123` | `http://localhost:3000/dashboard/buyer` |

The seed creates 14 listings spanning every status (`APPROVED`, `RESERVED`, `SOLD`, `PENDING`, `REJECTED`, `DRAFT`) so approval queues, filters and dashboards can be demonstrated immediately, backed by 24 local images (`backend/uploads/seed-1.jpg` to `seed-24.jpg`). The seed is non-destructive and idempotent: re-running it skips existing records and preserves administrator changes to platform settings.

---

## Local Setup (MySQL + Backend + Frontend)

Three components, no containers: **MySQL** (database) → **backend** (Express API on port `8000`) → **frontend** (Next.js on port `3000`).

### Prerequisites
- **Node.js** v20.11+ (v22 LTS recommended) and npm
- **XAMPP** (or MySQL 8 / MariaDB 10.5+) with MySQL/MariaDB running on port `3306`
  - Default XAMPP credentials used in `.env.example`: user `root`, empty password (`mysql://root:@127.0.0.1:3306/sridi_real_estate`).
  - If your MySQL root account has a password, update `DATABASE_URL` accordingly (`mysql://root:YOUR_PASSWORD@127.0.0.1:3306/sridi_real_estate`).

### 1. Install dependencies (separately inside each folder)

```powershell
# In terminal 1 (or VS Code terminal 1):
cd backend
npm install

# In terminal 2 (or VS Code terminal 2):
cd frontend
npm install
```

### 2. Configure environment variables

Each folder reads its own env file:
- `backend/.env` (create by running `Copy-Item .env.example .env` inside `backend/`): `DATABASE_URL` defaults to `mysql://root:@127.0.0.1:3306/sridi_real_estate`, `PORT=8000`, `CLIENT_URL=http://localhost:3000,http://127.0.0.1:3000`. Set strong random `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` values (minimum 16 characters).
- `frontend/.env.local` (create by running `Copy-Item .env.example .env.local` inside `frontend/`): `NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1` and `NEXT_PUBLIC_UPLOAD_URL=http://localhost:8000/uploads`.

### 3. Create databases, run migrations and seed (from `backend/`)

Start MySQL in XAMPP, then create `sridi_real_estate` (and `sridi_test` if you want to run automated tests) via XAMPP Shell or phpMyAdmin:

```sql
CREATE DATABASE IF NOT EXISTS sridi_real_estate CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS sridi_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Then inside the **`backend/`** folder:

```powershell
cd backend
npm run db:generate       # Generates Prisma client
npm run db:deploy         # Applies committed migrations (prisma migrate deploy)
npm run db:seed           # Seeds demo users, categories, settings and 14 demo listings (idempotent)
```

> `npm run db:migrate` (`prisma migrate dev`) is also available when developing new schema changes. After `prisma generate` or schema edits, run **TypeScript: Restart TS Server** in VS Code if red squiggles appear on Prisma queries.

### 4. Start backend and frontend (two separate terminals, no root script needed)

**Terminal 1 — Backend (`:8000`):**
```powershell
cd backend
npm run dev
```
Health check: `http://localhost:8000/api/v1/health` → `{"success":true,"data":{"status":"ok","service":"sridi-api"}}`.

**Terminal 2 — Frontend (`:3000`):**
```powershell
cd frontend
npm run dev
```

Open `http://localhost:3000` in your browser. Authentication cookies use `path=/` and `sameSite=lax` on `localhost`, so cookies set by port `8000` are sent by port `3000` requests (CORS `CLIENT_URL` includes `http://localhost:3000` and `http://127.0.0.1:3000` with credentials enabled).

Open `http://localhost:3000` in your browser. Authentication cookies use `path=/` and `sameSite=lax` on `localhost`, so cookies set by port `8000` are sent by port `3000` requests (CORS `CLIENT_URL` is `http://localhost:3000` with credentials enabled).

---

## Nepalese Area Unit Normalization

All listings store both the seller-entered value/unit (`areaValue`, `areaUnit`) and a normalized internal value in square feet (`areaSqft`, `Decimal(14,4)`), used for area filtering and sorting. Conversion factors (rounded to 4 decimal places):

| Unit | Enum | Square feet per unit | Hierarchy |
|---|---|---|---|
| Aana | `AANA` | 342.25 | 1 Ropani = 16 Aana |
| Paisa | `PAISA` | 85.5625 | 1 Aana = 4 Paisa |
| Daam | `DAAM` | 21.3906 (exact 21.390625) | 1 Paisa = 4 Daam |
| Ropani | `ROPANI` | 5,476 | Kathmandu hill system |
| Bigha | `BIGHA` | 65,340 | 1 Bigha = 20 Kattha |
| Kattha | `KATTHA` | 3,267 | Terai system |
| Dhur | `DHUR` | 163.35 | 1 Kattha = 20 Dhur |
| Square feet | `SQFT` | 1 | — |
| Square metre | `SQM` | 10.7639 (exact 10.7639104167) | Metric |

---

## Listing Lifecycle & Visibility Rules

- `DRAFT` → (seller submits, requires ≥ 1 photo) → `PENDING`
- `PENDING` → (admin approves, requires ≥ 1 photo) → `APPROVED`
- `PENDING` → (admin rejects, remarks required) → `REJECTED` → (seller edits & resubmits) → `PENDING`
- `APPROVED` → (seller) → `RESERVED` or `SOLD` or `DRAFT`
- `RESERVED` → (seller) → `SOLD` or `DRAFT`
- `SOLD` → (seller) → `DRAFT` (re-list a previously sold/draft property; must be re-submitted for admin approval to become public again as `APPROVED`)

Every status transition is recorded in `PropertyStatusHistory`. Status changes on create/submit/review/write actions are transactional and audited.

---

## Testing & Quality Checks

### Automated unit & integration/workflow tests (Vitest + Supertest)

Tests run against a **dedicated, isolated database `sridi_test`** — never `sridi_real_estate`. `tests/globalSetup.ts` refuses to run if `DATABASE_URL` does not point to `sridi_test`, and synchronizes the schema with `prisma db push --skip-generate` before truncating tables for each run. Rate limiters are skipped when `NODE_ENV=test`.

```powershell
# Create the test DB once (if not already created):
# CREATE DATABASE sridi_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

cd backend
npm test
```

Result: **62 passed** across 4 test files:
- `tests/units.test.ts` — **10** unit tests (area units, slugs, Zod validators).
- `tests/search-filters.test.ts` — **16** unit tests (77-district province map & aliases, location pair validation, `propertyQuerySchema` ranges/enums/amenities/dates, `buildPropertyWhere` AND semantics and `buildPropertyOrder`).
- `tests/workflow.test.ts` — **34** API integration/workflow tests (auth/RBAC, CORS, password reset, uploads/avatars/image management, listing lifecycle, inquiry thread reuse & close/reopen & read receipts, report moderation guards & deep-link notifications, category/amenity active rules, public settings validation, suspension, plus public search/advanced filters, category+type AND, Nepal `listedAfter` offset, location cascade validation and `/properties/locations`).
- `tests/realtime.test.ts` — **2** live Socket.IO tests (unauthenticated handshake rejected; personal user-room delivery of inquiry, chat, read-receipt, report and notification events with participant privacy, using real socket connections without joining conversation rooms first).

### End-to-end smoke test against running dev servers

With backend on `8000` and frontend on `3000` running (and seeded):

```powershell
cd backend
npm run test:smoke
# or: node scripts/smoke-test.mjs
```

Result: **70 passed, 0 failed** (health service `sridi-api`, 14 public/404 pages Sridi branding & zero legacy brand strings, public listing visibility rules, anonymous detail access, active-only public catalog, `/settings/public`, 12 live search/advanced-filter/province-district checks, 3 role logins, role-scoped endpoints, `?all=true` admin catalog, cross-role RBAC denials incl. buyer-only `POST /inquiries`, 12 dashboard HTML routes). The smoke script is non-destructive to seeded data.

### Type checking & production builds

```powershell
# Inside backend/
npm run build          # tsc -> dist/server.js (run `npm start` for production)

# Inside frontend/
npm run typecheck      # tsc --noEmit
npm run build          # Next.js optimized production build (run `npm start` for production)
```

See [`docs/TESTING.md`](docs/TESTING.md) for the full test case matrix.

---

## Documentation

- **Architecture, diagrams & database design:** [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) (Mermaid system architecture, use-case, DFD Level 0/1/2, ER diagram, listing state machine and sequence diagrams)
- **REST API reference:** [`docs/API.md`](docs/API.md) (all `/api/v1` endpoints, auth requirements, request bodies, response envelopes and error codes)
- **Testing documentation:** [`docs/TESTING.md`](docs/TESTING.md)
- **Postman collection:** [`docs/postman/Sridi.postman_collection.json`](docs/postman/Sridi.postman_collection.json) (76 requests across 5 folders with automated ID-capture test scripts) and environment [`docs/postman/Sridi.postman_environment.json`](docs/postman/Sridi.postman_environment.json) — import both into Postman and select the **Sridi Local Development** environment; login requests automatically store HTTP-only cookies in Postman's cookie jar.
