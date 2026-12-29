# Sridi Real Estate Management System — Testing Documentation

This document describes the testing strategy, test environment, automated test cases and verified results, end-to-end smoke testing, build/typecheck verification and manual UI test cases for **Sridi Real Estate Management System** (TU BCA project).

---

## 1. Testing Strategy

Sridi uses a layered testing strategy:

1. **Unit testing** — pure business rules (Nepalese area unit conversions, slug generation, Zod request validators) tested directly without network or database dependencies.
2. **API integration & workflow testing** — real Express application exercised through HTTP (`supertest`) against an **isolated MySQL test database (`sridi_test`)**, testing real middleware (auth cookies, JWT verification, RBAC, Multer uploads, Zod validation) and Prisma transactions end-to-end.
3. **Realtime Socket.IO integration testing** — a real HTTP server + Socket.IO `Server` (`initSocket(httpServer)`) bound on an ephemeral port, with real `socket.io-client` websocket connections authenticated via `sridi_access` cookies, verifying personal-room delivery, room-join authorization, deduplicated events and outsider privacy.
4. **End-to-end smoke testing** — live running backend (`http://localhost:8000`) and frontend (`http://localhost:3000`) tested via `scripts/smoke-test.mjs` using Node's native `fetch` against the seeded demonstration database (`sridi_real_estate`). Non-destructive to seeded data.
5. **Static & production verification** — TypeScript compiler checks (`tsc --noEmit`) on both packages and full production builds (`tsc` for backend, `next build` for frontend, which also runs Next's built-in type and lint checks).
6. **Manual UI & acceptance testing** — scripted browser scenarios covering buyer, seller and administrator journeys, role boundaries, realtime updates without page refresh, legal disclaimers and responsive design.

### Tools
| Tool | Version / Package | Purpose |
|---|---|---|
| Vitest | `^3.2.7` (dev dependency `^3.0.8`) | Test runner (`vitest run`), assertions, isolated setup |
| Supertest | `^7.0.0` | In-process HTTP requests with persistent cookie agents (`request.agent(app)`) and direct `Cookie` header requests |
| Socket.IO / socket.io-client | `socket.io` (backend), `^4.8.4` (`socket.io-client` resolved from frontend via `createRequire`) | Live realtime server in `realtime.test.ts` and websocket clients without adding a duplicate backend dependency |
| Prisma CLI | `^6.5.0` | `prisma db push --skip-generate` to synchronize test DB schema |
| MySQL / MariaDB | XAMPP MariaDB on `127.0.0.1:3306` | Real relational database (`sridi_test` for automated tests, `sridi_real_estate` for smoke/manual) |
| Node.js | v22+ (native `fetch`, `FormData`) | `scripts/smoke-test.mjs` live server checks |

---

## 2. Test Environment & Isolation Safeguards

### 2.1 Dedicated Test Database
- Development/seeded database: `sridi_real_estate`
- Automated test database: **`sridi_test`** (`mysql://root:@127.0.0.1:3306/sridi_test`)

`backend/vitest.config.ts` forces `NODE_ENV=test` and overrides `DATABASE_URL` to `mysql://root:@127.0.0.1:3306/sridi_test` (or `TEST_DATABASE_URL` when explicitly set to a `sridi_test` URL) regardless of the developer's local `.env` file. It also sets:
- `fileParallelism: false` so test files do not race while truncating shared tables.
- `tests/search-filters.test.ts` is a pure unit suite (location map/aliases, `propertyQuerySchema`, `buildPropertyWhere`/`buildPropertyOrder` builders) and performs no database writes.
- `testTimeout: 30000` and `hookTimeout: 120000` (socket/DB setup headroom).
- `UPLOAD_DIR` pointing to an isolated **`backend/uploads-test`** directory so upload/delete tests never touch development `backend/uploads` files.
- `CLIENT_URL: 'http://localhost:3000,http://127.0.0.1:3000'` and test-only JWT secrets.

`backend/tests/globalSetup.ts`:
1. Resolves `TEST_DATABASE_URL` (or shell `DATABASE_URL` if it contains `/sridi_test`, else default `sridi_test` URL), and **throws an error refusing to run** if it does not target `sridi_test`.
2. Runs `npx prisma db push --skip-generate` to ensure all 20 tables match `schema.prisma` (including `Inquiry @@unique([propertyId, buyerId])`).
3. Guards `path.basename(uploadDir) === 'uploads-test'`, then deletes and recreates `backend/uploads-test` so every run starts with a clean upload directory.

Inside `tests/workflow.test.ts` and `tests/realtime.test.ts` (`beforeAll`), both re-verify `process.env.DATABASE_URL?.includes('sridi_test')`, then with `FOREIGN_KEY_CHECKS = 0` truncate all 20 tables before seeding fresh test fixtures (`workflow.test.ts`: admin user, seller, second seller, buyer, `HOUSE`/`LAND` categories and `Parking` amenity; `realtime.test.ts`: admin, seller, buyer and a `House` category + public villa listing).

### 2.2 Test-specific Configuration
- JWT secrets in `vitest.config.ts` are test-only strings; access token TTL `15m`, refresh token TTL `7d`.
- Rate limiters (`apiRateLimiter`, `authRateLimiter`, `writeRateLimiter`) in `src/middleware/security.ts` use `skip: () => process.env.NODE_ENV === 'test'` so deterministic test loops do not hit `429` throttling. Rate limiting remains active in `development` and `production`.
- **Socket.IO is optional in REST-only tests** (`workflow.test.ts` does not attach `io` to `initSocket`, so all `emit*` helpers no-op safely when `io` is null and REST flows behave identically). In `realtime.test.ts`, a real `http.createServer(app)` + `initSocket(httpServer)` is started on an OS-assigned free port (`listen(0, '127.0.0.1')`) and closed in `afterAll`.
- Email service without SMTP logs `[Dev email] ...` to console and returns `delivered: false`; password reset endpoint still returns `devResetUrl` in non-production so tests can extract the token and test reset + replay prevention.

### 2.3 Running Automated Tests
Prerequisite: MySQL running on port 3306 and database `sridi_test` created once:

```sql
CREATE DATABASE IF NOT EXISTS sridi_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Command (run from inside `backend/`):

```powershell
cd backend
npm test
```

---

## 3. Automated Unit Test Cases (`backend/tests/units.test.ts`)

**Result: 10 / 10 passed.**

| ID | Test Name (as implemented) | Inputs / Action | Expected Result | Status |
|---|---|---|---|---|
| UT-01 | `converts Ropani to square feet (1 Ropani = 5476 sq ft)` | `toSquareFeet(1, 'ROPANI')`, `toSquareFeet(2.5, 'ROPANI')` | `5476` and `13690` sq. ft. | PASS |
| UT-02 | `converts Aana, Paisa and Daam hierarchically` | `1 AANA`, `16 AANA`, `1 PAISA`, `4 PAISA`, `1 DAAM`, `4 DAAM` | `342.25` sq. ft./Aana; 16 Aana = 1 Ropani; 1 Paisa = 85.5625; 4 Paisa = 1 Aana; 1 Daam ≈ 21.3906 (4-dp rounding); 4 Daam ≈ 1 Paisa | PASS |
| UT-03 | `converts Bigha, Kattha and Dhur Terai units` | `1 BIGHA`, `1 KATTHA`, `20 KATTHA`, `1 DHUR`, `20 DHUR` | `65340` sq. ft./Bigha, `3267`/Kattha, 20 Kattha = 1 Bigha, `163.35`/Dhur, 20 Dhur ≈ 1 Kattha | PASS |
| UT-04 | `converts metric and imperial square units` | `toSquareFeet(100, 'SQFT')`, `toSquareFeet(1, 'SQM')` | `100` and `≈ 10.7639` (4-dp precision) | PASS |
| UT-05 | `round-trips square feet conversions for every area unit` | Loop over all 9 keys of `SQFT_PER_UNIT` with value `3` | `fromSquareFeet(toSquareFeet(3, u), u)` ≈ `3` (to 3 decimals) and `AREA_UNIT_LABELS[u]` non-empty for all 9 units | PASS |
| UT-06 | `rejects zero, negative and non-finite area values` | `toSquareFeet(0, 'AANA')`, `-5 ROPANI`, `NaN SQFT` | Throws `"Area value must be a positive number"` for all 3 | PASS |
| UT-07 | `slugifies Nepali real estate titles into URL-safe slugs` | `slugify('  3 BHK House in Lalitpur, Nepal! ')` | `'3-bhk-house-in-lalitpur-nepal'` | PASS |
| UT-08 | `enforces password complexity on registration` | `registerSchema.safeParse` with `'weakpass'` vs `'Strong123'` and uppercase email | Weak password fails; valid input succeeds, lowercases email (`a@example.com`) and preserves `role: 'SELLER'` | PASS |
| UT-09 | `parses JSON-string houseDetail, landDetail and amenityIds from multipart forms` | Multipart-style string values (`priceNpr: '18500000'`, `negotiable: 'true'`, `roadAccess: 'false'`, JSON strings for `houseDetail`/`landDetail`/`amenityIds`, empty `sellerContactEmail: ''`) | Coerced `priceNpr` number, booleans `true`/`false`, `houseDetail.bedrooms = 4`, default `parkingSpaces = 0`, `landDetail.roadType = 'BLACKTOP'`, `amenityIds = ['am-1','am-2']` | PASS |
| UT-10 | `rejects malformed property values with field-level issues` | Short title/description, negative price, zero area, `areaUnit: 'INVALID'`, short phone | `safeParse.success === false`; Zod issue paths include `title`, `priceNpr`, `areaUnit` | PASS |

### Search, Location & Filter Unit Test Cases (`backend/tests/search-filters.test.ts`)

**Result: 16 / 16 passed** (unit tests; no database writes).

| ID | Test Name (as implemented) | Inputs / Action | Expected Result | Status |
|---|---|---|---|---|
| SF-01 | `contains exactly 7 provinces and all 77 unique districts with official counts` | `NEPAL_DISTRICTS`, `NEPAL_PROVINCES` | 7 provinces; counts `13, 11, 14, 8, 12, 10, 9`; 77 total, 77 unique | PASS |
| SF-02 | `places historically misassigned districts in their true provinces` | `provinceOfDistrict`, `districtBelongsToProvince` | Gorkha → Gandaki, Chitwan → Bagmati, Dolpa/Humla/Jumla/Mugu → Karnali, Nawalpur → Gandaki, Nawalparasi East & Rukum East → Lumbini, Rukum West → Karnali | PASS |
| SF-03 | `resolves common legacy and alternate district spellings and aliases in search` | `resolveDistrict`, `districtMatchValues` | `Kavre` → `Kavrepalanchok`, `Nawalparasi West` → `Nawalpur`, `Parasi` → `Nawalparasi East`, province-aware bare `Nawalparasi` | PASS |
| SF-04 | `validates province/district pairs and rejects cross-province or unknown combinations with 422` | `validateLocationPair` | Canonical pair for valid input; `AppError` statusCode `422` for mismatch, unknown province or unknown district | PASS |
| SF-05 | `normalizes case-insensitive type, status, furnishing and sort values` | `propertyQuerySchema.parse({ type:'land', status:'sold', sort:'popular' })` | `type: 'LAND'`, `status: 'SOLD'`, `sort: 'popular'` | PASS |
| SF-06 | `rejects non-public statuses and unsupported sort values` | `status: DRAFT / PENDING`, `sort: random`, `type: CASTLE` | `safeParse.success === false` for all | PASS |
| SF-07 | `enforces min <= max for price and area ranges` | Inverted vs equal price/area pairs | Inverted pairs rejected; equal pairs accepted | PASS |
| SF-08 | `rejects non-numeric filter inputs and impossible calendar dates` | `minPrice='abc'`, `bedrooms='2.5'`, `listedAfter='2026-02-30'` vs `'2026-12-15'` | Invalid inputs rejected; valid date accepted | PASS |
| SF-09 | `parses amenities from comma-separated strings, repeated params, JSON strings and arrays` | Comma-separated, arrays, JSON strings, `''` | Deduplicated string array (`['parking', 'electricity']`); `''` → `undefined` | PASS |
| SF-10 | `applies category and type together (AND) rather than letting category bypass type` | `buildPropertyWhere({ category:'house', type:'LAND' })` | `AND` contains `{ category: { is: { slug:'house', type:'LAND' } } }` | PASS |
| SF-11 | `keeps default public statuses unless a specific public status is requested` | `{}` vs `{ status: 'SOLD' }` | Default `{ status: { in: PUBLIC_STATUSES } }`; `SOLD` override | PASS |
| SF-12 | `searches keyword across province, landmark, district, municipality and category name` | `buildPropertyWhere({ q: 'Pokhara' })` | `OR` covers `title`, `description`, `address`, `landmark`, `municipality`, `district`, `province`, `category` | PASS |
| SF-13 | `handles parking true/false symmetrically and featured=false without hiding featured rows` | `parking: 'true'/'false'`, `featured: 'true'/'false'` | `parking=false` wraps parking OR in `NOT`; `featured=false` omits `isFeatured`; `featured=true` sets `isFeatured: true` | PASS |
| SF-14 | `uses Nepal local midnight (+05:45) for listedAfter` | `listedAfter: '2026-12-15'` | `publishedAt >= 2026-12-14T18:15:00.000Z` | PASS |
| SF-15 | `builds landDetail, amenity AND, municipality partial and canonical district filters` | Combined land/amenity/municipality/province/district query | `landDetail` filter, `municipality contains`, canonical province/district, one `amenities.some` clause per slug | PASS |
| SF-16 | `orders popular by viewCount desc with deterministic tie-breakers` | `buildPropertyOrder('popular')` | `[{ viewCount: 'desc' }, { publishedAt: 'desc' }, { id: 'asc' }]` | PASS |

---

## 4. Integration & Workflow Test Cases (`backend/tests/workflow.test.ts`)

**Result: 34 / 34 passed** (listed in exact execution order; IT-24–IT-34 run in the nested `Public search, advanced filters and cascading locations` group after IT-23).

| ID | Scenario (Test Name) | Steps / Coverage | Assertions / Expected Result | Status |
|---|---|---|---|---|
| IT-01 | `GET /health responds with ok` | `GET /api/v1/health` | HTTP 200, `body.data.status === 'ok'` | PASS |
| IT-02 | `sets HTTP-only cookies on registration and login, and rejects bad credentials` | Register seller/seller2/buyer in `beforeAll`; login buyer; inspect `Set-Cookie`; login wrong password; `GET /auth/me` with agent cookie | Login 200; `Set-Cookie` includes `sridi_access=`, `sridi_refresh=` and `httponly`; response body never contains `passwordHash`; wrong password → 401; `/auth/me` returns logged-in email | PASS |
| IT-03 | `enforces role-based access control on admin and seller endpoints` | `GET /admin/stats` as anonymous, buyer, seller, admin; buyer `POST /properties` | 401 anonymous, 403 buyer, 403 seller, 200 admin; buyer property create → 403 | PASS |
| IT-04 | `rejects invalid registration passwords and duplicate emails` | Register with `'short'` password; register with existing email in different case (`BUYER@test.sridi`) | Weak password → 422 with array `errors`; duplicate email → 409 or 422 (case-normalized collision rejected) | PASS |
| IT-05 | `supports the full password reset flow with single-use tokens` | `POST /auth/forgot-password` → extract `devResetUrl` token → `POST /auth/reset-password` → replay same token → login old & new passwords | Forgot 200 with `devResetUrl`; reset 200; replay → 400; old password login → 401; new password login → 200 | PASS |
| IT-06 | `seller creates a multipart house draft with JSON-string houseDetail and normalized sqft` | `POST /properties` multipart with 4 Aana area, `houseDetail` JSON (`bedrooms:4, bathrooms:3, parkingSpaces:1, furnishingStatus:SEMI_FURNISHED`), `amenityIds` JSON, 1×1 PNG file | 201; `status === 'DRAFT'`; `areaSqft ≈ 4 × 342.25 = 1369`; `houseDetail.bedrooms === 4`; 1 amenity linked | PASS |
| IT-07 | `rejects non-image file uploads` | Attach `notes.txt` (`text/plain`) to `POST /properties` | HTTP 400 (Multer file filter rejects non-image) | PASS |
| IT-08 | `enforces ownership and privacy on non-public listings` | Anonymous GET detail by slug; public list check; other seller GET detail & PATCH price; buyer PATCH price; owner GET detail; admin GET detail | Anonymous detail → 404; DRAFT absent from public list; other seller detail → 404 and edit → 403; buyer edit → 403; owner GET → 200 with `{ property, related, isFavorite }` and `sellerContactPhone` preserved; admin GET → 200 | PASS |
| IT-09 | `requires a photograph before submitting for approval` | Create land draft via JSON (`landDetail` JSON string, no photo) then `POST /:id/submit` | Create 201 (`DRAFT`), submit → 400 | PASS |
| IT-10 | `runs DRAFT -> PENDING -> REJECTED -> PENDING -> APPROVED lifecycle with notifications and public visibility` | Submit draft → check public 404 & queue presence → reject without remarks → reject with remarks → check seller `adminRemarks` & `LISTING_REJECTED` notification → resubmit → approve → check public 200 & phone → feature & check `/properties/featured` | PENDING not public (404) and present in `/admin/approvals`; reject w/o remarks → 400; reject with remarks → 200 `REJECTED` & saved `adminRemarks`; seller notified; resubmit 200; approve 200 `APPROVED`; public detail 200; feature 200 and appears in featured list | PASS |
| IT-11 | `supports buyer favorites, inquiries, chat messaging and inquiry status updates` | Buyer toggles favorite; seller/admin/anonymous attempt `POST /inquiries`; buyer sends inquiry; seller lists conversations & replies; buyer reads messages & marks read; seller sets status `RESPONDED`; inspect rich `GET /conversations` fields | Favorite add 201 `{ isFavorite: true }` and listed in `/favorites`; `POST /inquiries` → **403 seller, 403 admin, 401 anonymous**; buyer inquiry 201 with `conversation.id`; seller conversation row has `unreadCount >= 1`; seller reply 201; buyer sees ≥ 2 messages; mark read 200; status `RESPONDED` 200; buyer inquiry shows `RESPONDED` and seller phone `9800000001`; seller conversation row includes `inquiryId`, `inquiry.status === 'RESPONDED'`, `buyer.profile.phone === '9800000009'` and `seller.profile.phone === '9800000001'` | PASS |
| IT-12 | `reuses one thread per buyer/property, enforces close/reopen rules, read receipts and seller stats` | Re-`POST /inquiries` on existing non-closed thread; count seller conversations for property; non-participant message/status attempts; buyer `RESPONDED`; seller stats; seller mark read; close thread & test all 3 message paths; reopen & test reply status transitions; buyer close/reopen; compare `unread` to DB count | Follow-up returns **200** with `isExisting === true`, **same `inquiry.id` and `conversation.id`**, `status === 'OPEN'`, `message.body` containing new text and `firstMessage.id === message.id`; seller has **exactly 1** conversation for that property; non-participant `GET .../messages` → 403 and `PATCH .../status` → 403; buyer `RESPONDED` → **400**; seller stats `unreadMessages >= 1` and numeric `openInquiries`/`unreadNotifications`; seller `/read` → `unreadCount === 0` and all buyer messages `isRead === true`; after `CLOSED`: buyer chat → **400**, seller chat → **400**, `POST /inquiries` → **400**; buyer reopen `OPEN` → 200; buyer chat → 201; seller chat → `RESPONDED`; buyer chat → `OPEN`; buyer `CLOSED` and `OPEN` both → 200; `GET /notifications` `unread` equals `prisma.notification.count({ isRead: false })` | PASS |
| IT-13 | `handles property reports and admin moderation with reporter notification` | Buyer `POST /reports` (`INCORRECT_PRICE`); admin lists `PENDING` reports and patches report to `ACTION_TAKEN` with `adminRemark`; buyer checks notifications & read-all | Report create 201; present in `/admin/reports?status=PENDING`; review 200; buyer has `REPORT_RESOLVED` notification with `link === '/dashboard/buyer/settings'`; `read-all` → 200 | PASS |
| IT-14 | `blocks self-reports and duplicate pending reports and notifies admins/reporters with deep links` | Seller reports own listing; buyer reports listing twice while `PENDING`; admin checks `REPORT_RECEIVED`; admin reviews (`REVIEWED` with remark) and buyer checks notification; buyer reports again after review → admin `DISMISSED` | Self-report → **400**; first report → **201**; duplicate pending report → **409**; admin has `REPORT_RECEIVED` notification with `link === '/dashboard/admin/reports'`; review 200; buyer `REPORT_RESOLVED` body contains `'Reviewed by admin team'` and `link === '/dashboard/buyer/settings'`; new report after review → **201** and `DISMISSED` review → **200** | PASS |
| IT-15 | `manages categories and amenities (CRUD with auto slugs and delete guards)` | Admin creates category `Commercial Shop` → patch `isActive:false` → try deleting used `Residential House` category → delete new category → partial update preserving slug + attempted slug override → soft-deleted property reference guard → amenity partial toggle + CRUD | Category 201 with `slug: 'commercial-shop'`; update 200; delete used category → 400; delete unused → 200; sending `slug: 'attempted-slug-hijack'` with `{ isActive: false }` → **200 and `slug` unchanged** (`sortOrder`, `type`, `name` also unchanged); reactivate keeps `slug` & `sortOrder`; property in category soft-deleted by seller (200) → deleting category still returns **400** (never FK 500); amenity `isActive` toggle preserves `slug` and `isActive:false`; `Solar Water Heater` → `slug: 'solar-water-heater'` → delete 200 | PASS |
| IT-16 | `supports platform settings update and audit activity logging` | Admin `PATCH /admin/settings` (`contactPhone`, custom `supportHours`) then `GET /admin/settings` and `GET /admin/activity-logs` | Patch 200; GET returns updated `contactPhone` and `supportHours`; activity logs non-empty and `meta.total > 0` | PASS |
| IT-17 | `allows seller to mark APPROVED listing as RESERVED and SOLD, keeping them publicly visible` | Patch status `APPROVED → RESERVED → SOLD`; anonymous GET public detail; seller soft-delete `DELETE /properties/:id`; anonymous GET again | Both transitions 200; public detail 200 with `status === 'SOLD'`; delete 200; post-delete public detail 404 | PASS |
| IT-18 | `allows CORS from all configured CLIENT_URL origins and rejects unknown origins` | `GET /api/v1/health` with `Origin: http://127.0.0.1:3000`, `http://localhost:3000`, `http://evil.example` | `access-control-allow-origin` echoes `http://127.0.0.1:3000` and `http://localhost:3000`; header undefined for `http://evil.example` | PASS |
| IT-19 | `exposes safe public settings and strictly validates admin settings updates` | Anonymous `GET /settings/public`; admin updates `supportHours` + `internalOnlyKey`; re-check public & admin settings; invalid payloads and buyer caller | Public GET 200 with string `siteName`, `contactEmail`, `disclaimer`; after admin update `supportHours` appears in public feed while **`internalOnlyKey` is absent publicly but present in `GET /admin/settings`**; invalid `contactEmail` → **422**, empty `settings: {}` → **422**, non-string `siteName: 123` → **422**, reserved key `constructor` → **422**; buyer `PATCH /admin/settings` → **403** | PASS |
| IT-20 | `uploads, replaces and removes profile avatars with safe disk cleanup` | Seller `POST /auth/profile/avatar` (`avatar` PNG); non-image `.txt`; replace with second avatar; `GET /auth/profile`; `DELETE /auth/profile/avatar`; `POST` without file | First upload 200, `fullName === 'Test Seller'`, `avatarUrl` starts with `/uploads/` and file exists on disk; `.txt` → **400**; replacement 200 with new URL and **old file deleted from disk**; `/auth/profile` returns `fullName`; `DELETE` → 200 with `avatarUrl === null` and **second file unlinked**; missing file upload → **400** | PASS |
| IT-21 | `deletes individual property images, protects ownership, and keeps seed/shared files safe` | Create multipart draft with 2 PNG images; other seller deletes image 0; owner deletes image 0; check DB row & disk; unknown image ID; call `unlinkUnreferencedUpload` on `seed-*` file | Create 201 with 2 images; other seller → **403**; owner delete → **200** with 1 remaining image having `isPrimary === true` and DB `sortOrder === 0`, `isPrimary === true`, and **deleted file removed from disk**; unknown image → **404**; `seed-protected-test.jpg` is **never unlinked** by `unlinkUnreferencedUpload` | PASS |
| IT-22 | `enforces active category and amenity rules and filters inactive catalog items publicly` | Create category & amenity, deactivate both; query public lists vs admin `?all=true`; create listing with inactive category; create listing with inactive amenity; create listing with duplicate amenity IDs `[amenityId, amenityId]` | Public `/categories` and `/amenities` **exclude** inactive rows; admin `/categories?all=true` **includes** them; create with inactive category → **400**; create with inactive amenity → **400**; duplicate amenity IDs → **201** with `amenities.length === 1` | PASS |
| IT-23 | `suspends and reactivates users, blocking suspended accounts immediately` | Admin suspends buyer (`reason: 'Policy test suspension'`); buyer calls `/auth/me` and fresh login; admin reactivates; fresh login | Suspend 200; suspended `/auth/me` → 401/403 and login → 401/403; reactivate 200; login after reactivation → 200 | PASS |
| IT-24 | `applies type (case-insensitive) and category together without letting category bypass type` | Seeded search fixtures queried with `q=zxqfilter` and `type=land` / `type=house` / `category=residential-land&type=HOUSE` / `category=zxq-hill-plot` | Lowercase `type=land` → 3 LAND rows; `type=house` → 2 HOUSE rows; mismatched `category` + `type` → **0** rows; matching pairs return exact expected IDs | PASS |
| IT-25 | `searches keyword in landmark, province, district and category name` | `q=Pashupatinath`, `q=Zxq Hill Plot` (category name only), `province=Gandaki`, `q=Gandaki` | Each keyword mode returns exactly the matching fixture(s); province filter scopes results | PASS |
| IT-26 | `filters parking true and false (including amenity parking) and handles featured=false inclusively` | `parking=true`, `parking=false`, `featured=true`, `featured=false` | `parking=true` matches house `parkingSpaces` and land with `parking` amenity; `parking=false` is exact complement; `featured=false` still returns all 5 public rows including featured | PASS |
| IT-27 | `filters landUse, roadType and multi-amenity selections with AND semantics` | `landUse`, `roadType`, combined conflict, `amenities=parking,zxq-solar-backup` (comma & repeated query keys) | Single filters match correct plot; conflicting pair → 0; both amenity syntaxes return only the house having both amenities | PASS |
| IT-28 | `filters public listing status and never exposes non-public statuses or drafts` | `status=RESERVED`, `status=sold`, default public list, direct GET on DRAFT slug | Returns exact matching status rows; default list has only the 5 public fixtures (never draft); draft detail → 404 | PASS |
| IT-29 | `sorts by most viewed (popular) deterministically` | `sort=popular` | Order strictly `viewCount` desc: `[B(500), C(200), D(100), A(50), E(10)]` | PASS |
| IT-30 | `applies listedAfter from Nepal midnight (UTC+05:45) rather than UTC midnight` | `listedAfter=2026-12-15` against rows at `2026-12-14T18:30Z` (00:15 NPT Dec 15) and `18:00Z` (23:45 NPT Dec 14) | Includes `18:30Z` row and excludes `18:00Z` row (UTC midnight would wrongly include it) | PASS |
| IT-31 | `rejects inverted ranges, non-numeric inputs, non-public statuses and invalid dates with 422` | `minPrice > maxPrice`, `minArea > maxArea`, `minPrice=not-a-number`, `listedAfter=2026-02-30`, `status=DRAFT`, `status=PENDING` | All 6 return HTTP **422** with `success: false` | PASS |
| IT-32 | `matches district aliases and returns cascading municipality suggestions via /properties/locations` | `district=Nawalparasi West` (± `province=Gandaki`); `/properties/locations` base, `?province=Gandaki`, `?province=Bagmati&district=Chitwan` | Alias matches `Nawalpur` row; base returns 7 provinces & 77 districts; municipality lists scoped to province/district and exclude other districts' municipalities; static route not swallowed by `:slugOrId` | PASS |
| IT-33 | `validates province/district pairs on listing create and update (canonicalizing aliases)` | Create `Bagmati + Kaski`; create `bagmati + Kavre`; PATCH only `province=Gandaki`; PATCH `Gandaki + Kaski` | Mismatch → **422** with `field: 'district'` mentioning Gandaki; alias create → **201** with canonical `Bagmati` / `Kavrepalanchok`; province-only PATCH conflicting with stored district → **422**; consistent pair PATCH → **200**; cleanup delete → **200** | PASS |
| IT-34 | `validates profile province/district updates with partial-update inference and clearing` | `district=Kaski` only; then `province=Lumbini` only; explicit mismatch; explicit valid `Lumbini + Rupandehi` | District-only infers `Gandaki`; province-only clears stale Kaski district to `null`; explicit mismatch → **422**; explicit valid pair saved | PASS |

---

## 5. Realtime Socket.IO Integration Test Cases (`backend/tests/realtime.test.ts`)

**Result: 2 / 2 passed.**

Setup: starts `http.createServer(app)` with `initSocket(httpServer)` on an ephemeral port (`127.0.0.1:0`), truncates and seeds `sridi_test` (admin, seller, buyer, `House` category, public `Realtime Test Villa` listing). Clients connect using `socket.io-client` (resolved from `frontend/package.json` via `createRequire`) with `transports: ['websocket']`, `Origin: http://localhost:3000` and the user's `sridi_access` cookie in `extraHeaders.Cookie`.

| ID | Test Name (as implemented) | Steps / Coverage | Assertions / Expected Result | Status |
|---|---|---|---|---|
| RT-01 | `rejects unauthenticated socket handshakes` | Connect client with **no** auth cookie | Emits `connect_error` with `err.message === 'Unauthorized'` | PASS |
| RT-02 | `delivers inquiry, chat, read receipt and report events to personal user rooms with privacy` | Connect seller, buyer, admin and a newly registered **outsider seller** sockets (none join conversation room initially); outsider emits `conversation:join` with bogus ID. (1) Buyer `POST /inquiries`; (2) seller & buyer join real conversation room, seller replies; (3) buyer `POST .../read`; (4) seller closes inquiry; (5) buyer creates report, admin reviews with `adminRemark` | (1) Seller — **without joining conversation room** — receives `notification:new` (`type: 'NEW_INQUIRY'`, `id`/`title` truthy, `link === /dashboard/seller/messages?conversation=<id>`), `message:new` (`body` contains `'Hello seller'`, `sender.id === buyerId`) and `conversation:update` (`updatedAt` truthy). (2) Buyer receives `notification:new` `type: 'NEW_MESSAGE'` with `link === /dashboard/buyer/messages?conversation=<id>`; seller (in **both** `conversation:<id>` and `user:<sellerId>` rooms) receives `message:new` **exactly once** (`sellerMsgCount === 1`). (3) Seller receives `messages:read` with `conversationId` and `readerId === buyerId`. (4) Buyer receives `inquiry:update` (`status === 'CLOSED'`) and full `notification` (`title` truthy, `link === /dashboard/buyer/messages?conversation=<id>`). (5) Admin receives `notification:new` `REPORT_RECEIVED` with `link === '/dashboard/admin/reports'` and `body` containing `'Realtime Test Villa'`; on review, buyer receives `REPORT_RESOLVED` with `link === '/dashboard/buyer/settings'` and `body` containing `'Corrected listing price'`. Throughout, **outsider socket receives 0 `message:new` and 0 `notification:new` events** | PASS |

### Overall Automated Result Summary

```text
Test Files  4 passed (4)
Tests       62 passed (62)   [26 unit + 34 integration/workflow + 2 realtime Socket.IO]
Duration    ~20–35 seconds (isolated MySQL sridi_test DB + ephemeral Socket.IO server)
```

---

## 6. Defects Discovered and Fixed During Automated & End-to-End Testing

Writing and running the integration, realtime and smoke suites surfaced real bugs that unit tests or TypeScript compilation alone did not catch. All were fixed and re-verified:

1. **Anonymous property detail blocked by 401 (Route mounting order):**
   - *Cause:* `propertyRoutes.ts` used router-wide `router.use(requireAuth)` mounted at `/properties`, so anonymous `GET /properties/:slugOrId` was intercepted by `propertyRoutes` and returned 401 before reaching `publicDetailRoutes`.
   - *Fix:* Replaced router-wide `requireAuth` with per-route `requireAuth` on the seller/admin listing endpoints. Anonymous public detail now correctly returns 200 (and 404 for non-public statuses), while `/properties/mine`, `/properties/seller/stats` etc. remain protected.

2. **500 crash on JSON/non-multipart property creation:**
   - *Cause:* `createProperty` passed `req.files` (which is `undefined` when Multer does not run on JSON requests) into `createPropertyRecord`, where `files.map(...)` threw a TypeError.
   - *Fix:* Default parameter `files: Express.Multer.File[] = []` and controller fallback `req.files ?? []`. Non-multipart draft creation now succeeds cleanly (IT-09).

3. **Invalid `RESERVED → SOLD` transition restriction:**
   - *Cause:* Seller status endpoint required `existing.status === 'APPROVED'` for any non-draft target, so a reserved property could not be marked sold once a deal completed.
   - *Fix:* Implemented an explicit transition table (`APPROVED → [RESERVED, SOLD, DRAFT]`, `RESERVED → [SOLD, DRAFT]`, `SOLD → [DRAFT]`) and updated the seller UI to show "Mark sold" for both `APPROVED` and `RESERVED` listings.

4. **Missing `slug` on category/amenity creation & slug overwrite on partial update:**
   - *Cause:* `createCategory`/`createAmenity` omitted `slug`, causing Prisma validation errors. Separately, partial `PATCH /admin/categories/:id` allowed `slug` in body to overwrite the existing slug or reset unspecified fields.
   - *Fix:* `uniqueCatalogSlug(model, name)` generates collision-safe slugs on create; updates ignore `slug` (URLs never break on rename) and update only explicitly provided fields (`""` clears `description`/`icon`). Verified by IT-15.

5. **Category deletion crashed or ignored archived listings:**
   - *Cause:* Deleting a category referenced only by soft-deleted (archived) listings bypassed `deletedAt: null` count guards and hit a foreign-key constraint error (500), or broke historical references.
   - *Fix:* `deleteCategory` counts **all** properties referencing the category (including soft-deleted ones) and returns a clean `400` (`"Cannot delete a category with properties (including archived listings)"`), prompting admins to deactivate instead. Verified by IT-15.

6. **Duplicate inquiry threads & closed threads still accepting messages:**
   - *Cause:* Re-sending `POST /inquiries` created duplicate `Inquiry`/`Conversation` rows for the same `(propertyId, buyerId)`; `CLOSED` only blocked one of `POST /inquiries` or chat, and buyers could set `RESPONDED` or non-participants could alter status.
   - *Fix:* Added `@@unique([propertyId, buyerId])` (migration `20261229093000_inquiry_unique_property_buyer` with safe deduplication) + `Conversation.inquiryId @unique`. `POST /inquiries` reuses open/responded threads (`200`, `isExisting: true`, appends `Message`), is restricted to `BUYER` (`403` seller/admin), and `CLOSED` blocks both message and inquiry POSTs (`400`) until reopened (`OPEN`) by buyer, seller or admin. Verified by IT-11, IT-12.

7. **Sellers missed realtime inquiries unless already inside the chat room / duplicate socket events:**
   - *Cause:* Socket.IO events were emitted **only** to `conversation:<id>`, so a seller browsing another dashboard page never saw `message:new`/notifications without refreshing; conversely naively emitting to both conversation and user rooms without a single chained `io.to().to()` or naive room joins delivered duplicates.
   - *Fix:* Every socket auto-joins `user:<userId>` on authenticated connection; `emitNewMessage`/`emitMessagesRead` emit in one chained room list so Socket.IO deduplicates sockets belonging to both rooms (exactly-once per socket). Added `conversation:update`, `inquiry:update` and full-object `notification:new` (plus `{ type: 'SYNC' }` for read-all) with deep links. Frontend `RealtimeProvider` invalidates React Query caches (debounced 150 ms), patches `isRead` directly on `messages:read` and shows deep-link toasts. Verified by RT-02.

8. **Unread badge mismatches and false read loops:**
   - *Cause:* `GET /notifications` computed `unread` only across the returned 50 items, and marking read didn't notify other open tabs or clear conversation list badges reliably; chat UIs re-POSTed `/read` in render loops.
   - *Fix:* `unread` now uses `prisma.notification.count({ where: { userId, isRead: false } })`; `markConversationRead` returns `{ conversationId, markedRead }` and broadcasts `messages:read` + `conversation:update`; frontend tracks a stable `unreadSignature` so `/read` only fires when there are unread incoming messages. Verified by IT-12 and RT-02.

9. **Report moderation gaps (self-reports, duplicate spam, broken resolution links, admins not alerted):**
   - *Cause:* Users could report their own listing or file unlimited duplicate `PENDING` reports; admins weren't notified of new reports; `REPORT_RESOLVED` had no link or admin remark and `My reports` was missing from dashboards.
   - *Fix:* `createReport` returns `400` on self-report and `409` on existing `PENDING` report, and notifies all active admins (`REPORT_RECEIVED` → `/dashboard/admin/reports`); `reviewReport` notifies reporter (`REPORT_RESOLVED` → `/dashboard/buyer/settings` or `/dashboard/seller/settings` including `adminRemark`); shared `MyReportsPanel` shows status and remarks under both buyer and seller Settings. Verified by IT-13, IT-14, RT-02.

10. **Orphaned upload files, shared seed file deletion, public exposure of custom settings & inactive catalog rows:**
    - *Cause:* Replacing/removing avatars or deleting listing images left old files on disk (or risked deleting shared seed images); failed property uploads left partial files; `/categories` and `/amenities` returned deactivated rows to public visitors; `/admin/settings` was the only settings endpoint so public pages couldn't read site name without admin rights or leaked arbitrary keys.
    - *Fix:* `uploadService.ts` (`unlinkUnreferencedUpload` skips `seed-*` filenames and still-referenced URLs) + Multer error handler cleanup (`middleware/error.ts`), avatar `POST`/`DELETE /auth/profile/avatar`, `DELETE /properties/:id/images/:imageId` with `sortOrder`/`isPrimary` re-indexing; public catalog filters `isActive: true` unless admin passes `?all=true`; listing create requires active category and active (deduplicated) amenity IDs; new public allowlist endpoint `GET /settings/public` and strict `settingsSchema` validation. Verified by IT-19, IT-20, IT-21, IT-22.

11. **Missing `sellerContactName` on formatted responses / Daam precision mismatch:**
    - *Fix:* `formatProperty` falls back `sellerContactName` to profile full name; unit tests assert `Decimal(14,4)` 4-decimal rounding (`21.3906` for Daam) matching database storage precision.

---

## 7. End-to-End Smoke Testing (`backend/scripts/smoke-test.mjs`)

### Purpose
Verifies that the **actual running development servers** (Next.js on `3000` with seeded MariaDB and Express on `8000`) work together — catching issues that isolated in-process supertest cannot catch (CORS, cookies across ports, Next.js SSR/route compilation, seeded data integrity, `Sridi` branding, public settings, role guards).

### How to Run
Ensure both servers are running (in separate terminals: `npm run dev` inside `backend/` and `npm run dev` inside `frontend/`), then run inside `backend/`:

```powershell
npm run test:smoke
# Or: node scripts/smoke-test.mjs
```

Optional environment overrides: `SRIDI_API_URL` (default `http://localhost:8000/api/v1`) and `SRIDI_WEB_URL` (default `http://localhost:3000`). The script is **non-destructive** to seeded data (RBAC checks that are expected to fail with `403`/`401` do not create rows).

### Results: **70 passed, 0 failed**

| Group | Checks | Verified Assertions | Result |
|---|---|---|---|
| 1. Backend health (1 check) | 1 | `GET /health` returns 200 with `data.status === 'ok'` and `data.service === 'sridi-api'` | 1/1 PASS |
| 2. Public frontend pages render with Sridi branding (14 checks) | 14 | `/`, `/properties`, `/houses`, `/lands`, `/search`, `/about`, `/contact`, `/faq`, `/privacy-policy`, `/terms`, `/login`, `/register`, `/forgot-password` → HTTP 200; `/non-existent-page-xyz` → HTTP 404; every page's visible markup/metadata (outside `<script>` blocks, so Next dev RSC absolute-path debug strings like `...\Sridhi-Real-Estate\src\...` never cause false positives) contains `SRIDI` or `Sridi` and **zero** legacy brand strings (`Da-Java`, `dahava`, `Bechchha`, standalone `sridhi` regex) | 14/14 PASS |
| 3. Public properties API, catalog and public settings (5 checks) | 5 | `GET /properties?limit=5` returns non-empty array; every item status is `APPROVED`/`RESERVED`/`SOLD`; anonymous `GET /properties/:slug` returns 200 with matching `property.id`; `/categories` and `/amenities` return non-empty 200 with `isActive !== false` on every category; `GET /settings/public` returns 200 with string `siteName` containing `'Sridi'` and string `disclaimer` | 5/5 PASS |
| 3b. Search, advanced filters and province/district cascade (12 checks) | 12 | `type=LAND&category=house` → `meta.total === 0` (AND); lowercase `type=land` returns LAND only; `status=SOLD` returns SOLD only; `status=DRAFT` → 422; `minPrice > maxPrice` → 422; `minArea > maxArea` → 422; `sort=popular` orders `viewCount` desc; `landUse=AGRICULTURAL&roadType=GRAVEL` filters `landDetail`; `amenities=parking,electricity` requires both; `listedAfter` uses Nepal `+05:45` midnight; `/properties/locations` returns 7 provinces/77 districts and province-scoped municipalities; district alias `Nawalparasi West` → 200 | 12/12 PASS |
| 4. Role logins and protected endpoints (22 checks) | 22 | Logins set `sridi_access` cookies for `admin@sridi.example`, `seller@sridi.example`, `buyer@sridi.example` (3); all 8 admin GET endpoints (`/admin/stats`, `/admin/users`, `/admin/properties`, `/admin/approvals`, `/admin/reports`, `/admin/inquiries`, `/admin/activity-logs`, `/admin/settings`) return 200 (8); admin `/categories?all=true` returns 200 array with length ≥ public categories length (1); all 5 seller endpoints (`/properties/mine`, `/properties/seller/stats`, `/inquiries?as=seller`, `/conversations`, `/notifications`) 200 (5); all 5 buyer endpoints (`/buyer/stats`, `/favorites`, `/inquiries?as=buyer`, `/conversations`, `/notifications`) 200 (5) | 22/22 PASS |
| 5. Cross-role access denied (RBAC) and inquiry role guard (4 checks) | 4 | Buyer `/admin/stats` → 403; Seller `/admin/stats` → 403; Anonymous `/favorites` → 401; **Seller `POST /inquiries` → 403** (buyer-only inquiry creation) | 4/4 PASS |
| 6. Dashboard routes render HTML shell (12 checks) | 12 | `/dashboard/admin`, `/dashboard/admin/approvals`, `/dashboard/admin/reports`, `/dashboard/admin/categories`, `/dashboard/seller`, `/dashboard/seller/properties`, `/dashboard/seller/messages`, `/dashboard/seller/settings`, `/dashboard/buyer`, `/dashboard/buyer/favorites`, `/dashboard/buyer/messages`, `/dashboard/buyer/settings` all return HTTP 200 from Next.js | 12/12 PASS |
| **Total** | **70** | | **70/70 PASS** |

> Note: the script's legacy-brand regex checks visible markup/metadata outside `<script>` blocks. In Next.js dev mode, React flight payloads embed absolute source paths such as `C:\Users\...\Downloads\Sridhi-Real-Estate\frontend\src\...`, which would otherwise cause a false positive on the directory name.

### Additional Live Socket.IO End-to-End Verification (49 checks, executed against running dev servers)
A separate live integration run was executed against the running Express server (`:8000`), Next.js server (`:3000`) and seeded MariaDB (`sridi_real_estate`) using real `socket.io-client` websocket connections (logged in via HTTP cookies, `Origin: http://localhost:3000`), followed by **complete cleanup** of every test-created `Message`, `Conversation`, `Inquiry`, `PropertyReport`, `AdminActivityLog` and `Notification` row and uploaded avatar file.

**Result: 49 passed, 0 failed.** Coverage:
- Unauthenticated `POST /inquiries` → `401`; unauthenticated Socket.IO handshake rejected (`connect_error: 'Unauthorized'`); 4 role logins and 4 authenticated sockets connected.
- First buyer inquiry → `201` (`isExisting: false`), `message`/`firstMessage` alias consistency; seller **without joining the conversation room** received `NEW_INQUIRY` notification (`?conversation=` deep link), `message:new`, `conversation:update` and `inquiry:update` live.
- Second `POST /inquiries` on the same property → `200` (`isExisting: true`, same `inquiry.id`/`conversation.id`), live seller `message:new`, seller has exactly **one** conversation for the pair with rich `inquiryStatus`/`inquiry`/`lastMessage`/`unreadCount` fields.
- Seller joins room and replies → `201`, buyer (not in room) receives `NEW_MESSAGE` deep-link notification and `message:new` live; seller in both rooms receives `message:new` **exactly once** (`count === 1`); inquiry flips to `RESPONDED`; seller phone visible to buyer.
- Non-participant `GET messages` and `PATCH status` → `403`; buyer `PATCH RESPONDED` → `400`; seller/admin `POST /inquiries` → `403`; outsider socket attempting `conversation:join` with a real conversation ID receives **0** `message:new` and **0** `notification:new` events.
- Read receipts: buyer `/read` → `200` `{ conversationId, markedRead >= 1 }`, seller receives `messages:read` (`readerId` = buyer), buyer `unreadCount` becomes `0`, seller's sent messages flip `isRead: true`, seller's own `/read` clears seller `unreadCount`.
- Close/reopen: close → `200` with `conversation.id`, buyer receives live `inquiry:update(CLOSED)` and `SYSTEM` notification; `CLOSED` blocks buyer chat (`400`), seller chat (`400`) and `POST /inquiries` (`400`); buyer reopen → `200`, seller receives `SYSTEM` reopen notification, chat works again (`201`); seller stats expose numeric `openInquiries`/`unreadMessages`/`unreadNotifications`; `/notifications` `unread` equals DB count.
- Reports: buyer report → `201`, admin receives live `REPORT_RECEIVED` (`/dashboard/admin/reports` link, property title in body); duplicate pending → `409`; seller self-report → `400`; admin review (`ACTION_TAKEN` + `adminRemark`) → `200`, buyer receives live `REPORT_RESOLVED` (`/dashboard/buyer/settings` link, remark in body), `GET /reports/mine` shows `status` and `adminRemark`.
- Avatar upload (`POST /auth/profile/avatar` multipart `avatar`) → `200` `/uploads/...` URL served with HTTP `200`, then `DELETE /auth/profile/avatar` → `200` `avatarUrl: null`.

---

## 8. TypeScript and Production Build Verification

Executed after completing all modules and configuration updates:

| Check | Command | Working Directory | Result |
|---|---|---|---|
| Backend type check / build | `npm run build` (`tsc`) and `npx tsc --noEmit` | `backend/` | PASS — 0 errors (`dist/server.js` emitted) |
| Frontend type check | `npx tsc --noEmit` (`npm run typecheck`) | `frontend/` | PASS — 0 errors |
| Frontend production build | `npm run build` | `frontend/` | PASS — compiled in ~15s, linted/type-checked, **21/21 static pages generated**, **23 route entries (19 static `○` + 4 dynamic `ƒ`)** |

Frontend route table confirmed in production build:
- Static (`○` — 19): `/`, `/_not-found`, `/about`, `/compare`, `/contact`, `/dashboard/admin`, `/dashboard/buyer`, `/dashboard/seller`, `/faq`, `/forgot-password`, `/houses`, `/lands`, `/login`, `/privacy-policy`, `/properties`, `/register`, `/reset-password`, `/search`, `/terms`
- Dynamic server-rendered (`ƒ` — 4): `/dashboard/admin/[section]`, `/dashboard/buyer/[section]`, `/dashboard/seller/[section]`, `/properties/[slug]`

---

## 9. Manual / UI Acceptance Test Cases

Perform these tests in a browser with dev servers running (`http://localhost:3000`) and seeded database. Use separate browser profiles or incognito windows for simultaneous multi-role testing (cookies are shared per browser origin).

Demo accounts (seeded in `sridi_real_estate`):
- Admin: `admin@sridi.example` / `Admin@123`
- Sellers: `seller@sridi.example` / `Seller@123`, `seller2@sridi.example` / `Seller@123`
- Buyers: `buyer@sridi.example` / `Buyer@123`, `buyer2@sridi.example` / `Buyer@123`

| ID | Module | Test Steps | Expected Result |
|---|---|---|---|
| MT-01 | Branding & UI | Open home page, inspect header, footer, dashboard sidebars | Text wordmark `SRIDI` with gold accent bar displayed (no broken image logo); deep green primary buttons and gold highlights; zero `Sridhi` text anywhere |
| MT-02 | Registration | Go to `/register`, register new account with role `BUYER`, weak password (`abc`) then strong password | Weak password shows validation error; valid registration creates account, sets `sridi_access`/`sridi_refresh` cookies and redirects to buyer dashboard |
| MT-03 | Login & role redirect | Sign in as admin, seller, buyer one at a time | Admin lands on `/dashboard/admin`, seller on `/dashboard/seller`, buyer on `/dashboard/buyer`; header shows user name and sign-out button |
| MT-04 | Route protection | Sign in as buyer, manually enter `/dashboard/admin/users` and `/dashboard/seller/new` in address bar | Non-admin redirected or shown unauthorized notice by `useRequireAuth`; seller route inaccessible to buyer |
| MT-05 | Public search & filters | Open `/properties`, filter by district `Kathmandu`, type `LAND`, price range, sort `price_asc`, paginate | Only matching public listings shown; pagination counts update; `DRAFT`/`PENDING`/`REJECTED` listings never appear |
| MT-06 | Nepalese area units on search & detail | Search area range in sq. ft. for a listing advertised as `4 Aana` (`1369` sq. ft.) and open detail | Area displayed in original unit (Aana) with sq. ft. equivalent; listing matches the corresponding sq. ft. filter |
| MT-07 | Property detail & view count | Open an `APPROVED` property slug URL anonymously, then check detail again as seller (owner) | Anonymous detail loads photos, specs, amenities, seller contact card and related listings; view count increments for non-owner visits |
| MT-08 | Non-public URL privacy | Sign in as buyer and visit slug of a `DRAFT`/`PENDING` listing directly | Not-found message shown (API returns 404); owner seller and admin can still view detail via dashboard links |
| MT-09 | Buyer favorites | Sign in as buyer, favorite a listing from detail page, open `/dashboard/buyer/favorites`, toggle favorite off | Saved listing appears in favorites grid and count updates on buyer overview; unfavoriting removes it |
| MT-10 | Buyer compare & recently viewed | Open several property detail pages, visit `/dashboard/buyer/compare` and `/dashboard/buyer/recently-viewed` | Recently viewed lists viewed properties; compare table aligns price, area, bedrooms, amenities side-by-side |
| MT-11 | Buyer inquiry creation & thread reuse | As `buyer2` on a public listing owned by `seller`, send first inquiry; then send a second inquiry on the **same** listing from the property page follow-up card | First inquiry → `201` new thread; second inquiry on non-closed thread **reuses the same thread** (`isExisting: true`) instead of creating a second conversation in `/dashboard/buyer/messages`; property page shows existing-thread card with "Open conversation" link and follow-up form |
| MT-12 | Seller realtime inquiry alert & reply | Keep seller logged in in a second browser on `/dashboard/seller` (messages **not** open). Buyer sends a new inquiry. Seller clicks toast **Open** (or goes to Messages) and replies | Seller receives **instant toast and notification without page refresh** (`NEW_INQUIRY`, unread badge increments); clicking Open navigates to `/dashboard/seller/messages?conversation=<id>` with thread selected (desktop); seller reply sets status `RESPONDED`, buyer receives `NEW_MESSAGE` notification and message appears live in buyer's open thread without refresh |
| MT-13 | Buyer-only inquiry role guard | Sign in as seller, attempt `POST /api/v1/inquiries` via REST client (or property page of another seller) | API returns `403` (`Only buyers can start property inquiries`); seller can only reply to existing buyer inquiries from inbox |
| MT-14 | Close / reopen thread & chat blocking | In inbox, seller or buyer clicks **Close inquiry**; try sending a chat message and `POST /inquiries` from buyer property page; then buyer clicks **Reopen** and sends a message | While `CLOSED`: composer replaced by closed banner, `POST .../messages` and `POST /inquiries` both return **400** with clear toast, property page prompts to reopen; after reopening (`OPEN`), chat works again and other participant receives a `SYSTEM` notification with `?conversation=` link |
| MT-15 | Read receipts & unread badges | Buyer sends 2 messages; seller views thread; check seller sidebar/header badges and buyer message ticks | Opening/viewing thread marks incoming messages read once (`unreadCount` drops to 0, sidebar/header badges clear via `messages:read`/`conversation:update`); buyer sees seller's messages ticks change from `Sent` to `Read` live |
| MT-16 | Seller create listing (validation & uploads) | Sign in as seller → Add Property. Submit empty form to see client validation; then fill valid house details with `areaUnit: AANA`, attach 2 images, select amenities, submit form | Required field/length errors shown inline; non-image files rejected; draft saved with 201 and shown in `My Properties` as `DRAFT` |
| MT-17 | Seller submit without photo vs with photo | Create a draft with no image, try submit for approval; then edit draft to add an image and submit | Without image: submission blocked with clear error toast ("Add at least one photograph..."); with image: status changes to `PENDING` |
| MT-18 | Listing image management | Edit an existing draft with ≥2 images: reorder images, delete primary image | Order persists (`sortOrder` 0..n-1); deleting an image immediately removes it and unlinks its file from disk, promotes next image to primary (`isPrimary: true`) |
| MT-19 | Admin approval workflow — reject | Sign in as admin → Approvals. Open review dialog on the submitted listing, choose Reject without remarks, then with remarks | Without remarks: error shown (`400`); with remarks: listing moves to `REJECTED`, seller receives realtime `LISTING_REJECTED` notification and sees `adminRemarks` in My Properties |
| MT-20 | Admin approval workflow — approve & feature | Seller resubmits rejected listing; admin approves it in Approvals; then in Featured Listings toggles feature on | Listing becomes `APPROVED` with `publishedAt`; seller receives realtime toast (`link` → `/dashboard/seller/properties`); appears in public `/properties` and home page; if featured, appears on home featured section and `/properties/featured` |
| MT-21 | Seller reserve & sold lifecycle | As owner seller, mark approved listing `RESERVED`, then mark `SOLD`, then move back to `DRAFT` | Status badges update; `RESERVED` and `SOLD` remain publicly visible with status label; `DRAFT` disappears from public marketplace |
| MT-22 | Report a listing & admin moderation | As buyer, report a public listing (`INCORRECT_PRICE`) with details; immediately submit an identical report again; also try reporting own listing as seller. As admin open Reports and review as `ACTION_TAKEN` with remark | First report `201`; duplicate pending report shows **409** friendly toast ("already have a pending report"); self-report blocked (`400` or owner guard in UI); admin receives **realtime `REPORT_RECEIVED` notification** linking to `/dashboard/admin/reports`; after review buyer receives `REPORT_RESOLVED` linking to `/dashboard/buyer/settings` and **Settings → My reports** shows `ACTION_TAKEN` + `adminRemark` |
| MT-23 | Admin user suspension | As admin → Users, suspend a non-admin test user with reason, then test that user's API/dashboard, then reactivate | Suspended user's protected API calls fail (`403`); new logins blocked with suspension message; admin accounts cannot be suspended; reactivation restores access |
| MT-24 | Category & amenity management & inactive filtering | As admin → Categories, add new category (type `HOUSE`), rename it, deactivate it; try deleting an existing category linked to listings (including one with an archived property). Check public `/houses` filters and seller Add Property dropdown while admin Categories list is open | New category gets URL-safe slug; renaming **does not change slug**; inactive category disappears from public filters and seller Add Property dropdown while remaining visible in admin table (admin panel uses `?all=true`); deleting category linked to any listing (even archived) shows friendly `400` error toast |
| MT-25 | Platform settings & public settings allowlist | As admin → Settings, update `siteName` (e.g. `Sridi Real Estate Management System`), `contactPhone`, `officeAddress`, save, reload page; add custom key `supportHours` and private key `internalNote` and inspect `GET /api/v1/settings/public` | Values persist and reload; `siteName`/`contactPhone`/`officeAddress`/`supportHours` appear in `/settings/public`, `internalNote` does **not**; invalid `contactEmail` shows validation error (`422`); `UPDATE_SETTINGS` audit log recorded |
| MT-26 | Profile avatar upload & removal | As buyer/seller, open dashboard Settings, upload a JPG/PNG avatar, then click Remove avatar | Header/avatar preview updates immediately with `/uploads/...` URL; replacing avatar removes old file; removing sets `avatarUrl` to null and unlinks file on server |
| MT-27 | Activity logs | Perform approve/reject, user suspension, category creation, then open `/dashboard/admin/logs` and paginate | Each action appears with admin name/email, action badge, entity type/id, JSON metadata and timestamp |
| MT-28 | Password reset UI | Log out → `/forgot-password`, enter registered email, copy `devResetUrl` from API/network response (or check email if SMTP configured) → `/reset-password?token=...` | Password reset succeeds, old password no longer works, new password logs in |
| MT-29 | Profile & password settings | As buyer/seller, open dashboard Settings, update phone/bio/address, then change password | Profile updates reflected in header name/profile; password change signs user out and requires login with new password |
| MT-30 | Legal disclaimers & public info pages | Visit Home, About, FAQ, Terms, Privacy Policy, Contact and Admin dashboard | Clear disclaimer visible that administrative approval is not verification of legal land ownership or replacement of government registration; FAQ, contact details and policy text load cleanly; 404 page is Sridi-branded |
| MT-31 | Responsive layout & mobile messages master-detail | Resize browser to mobile width (375px) and tablet (768px), open dashboard sidebar toggle, Messages inbox, open a conversation and press Back | Sidebar collapses to drawer; on mobile `/dashboard/buyer/messages` shows conversation list first, tapping a conversation opens full-screen thread with working Back button to list (no auto-select forcing thread open on mobile); tables scroll horizontally |

---

## 10. Test Conclusion

- All **62 automated unit, integration/workflow and realtime Socket.IO tests pass** (`Test Files 4 passed (4)`, `Tests 62 passed (62)`), running safely against the isolated `sridi_test` database and isolated `uploads-test` folder.
- All **70 live smoke checks pass (70 passed, 0 failed)** against running frontend and backend servers and the seeded `sridi_real_estate` database.
- Both TypeScript codebases compile with zero errors, and the Next.js production build succeeds for all 23 route entries (19 static, 4 dynamic).
- Real integration, data-integrity, realtime-delivery and file-lifecycle defects found during testing were resolved and covered by regression assertions.
