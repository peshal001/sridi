# Sridi REST API Reference

**Base URL (development):** `http://localhost:8000/api/v1`  
**Static uploaded files:** `http://localhost:8000/uploads/<filename>`  
**Health check:** `GET http://localhost:8000/api/v1/health`

All endpoints are versioned under `/api/v1`. Requests and responses use JSON (`Content-Type: application/json`), except property create/update and file uploads which accept `multipart/form-data`.

---

## 1. Conventions

### 1.1 Authentication & Cookies
- **Login / register** set two HTTP-only cookies on the API origin:
  - `sridi_access` — JWT access token (`15m` expiry by default)
  - `sridi_refresh` — JWT refresh token (`7d` expiry by default, stored hashed in DB)
- Cookies use `httpOnly: true`, `sameSite: 'lax'`, `path: '/'`, and `secure: true` when `NODE_ENV=production`.
- Protected endpoints read the token from the `sridi_access` cookie **or** an `Authorization: Bearer <accessToken>` header.
- When access token expires (`401` with message `"Session expired. Please refresh your session."`), call `POST /auth/refresh` (which reads `sridi_refresh` cookie) to receive a rotated pair of cookies, then retry the original request. The frontend Axios interceptor performs this automatically.
- `optionalAuth` endpoints work anonymously and also recognize a valid logged-in user when cookies are present (used to compute `isFavorite`, allow owners/admins to view non-public detail, etc.).

### 1.2 Authorization Roles
| Shorthand | Meaning |
|---|---|
| `Public` | No authentication needed (may use optional auth) |
| `Auth` | Any active, non-suspended authenticated user |
| `SELLER/ADMIN` | Role must be `SELLER` or `ADMIN` |
| `BUYER` | Role must be `BUYER` |
| `ADMIN` | Role must be `ADMIN` |

Authorization failures:
- `401 Unauthorized` — missing/expired/invalid token or deleted account.
- `403 Forbidden` — authenticated but wrong role, suspended account, or non-owner trying to modify another user's resource/conversation.

### 1.3 Response Envelopes

**Success:**
```json
{
  "success": true,
  "data": { },
  "message": "Optional human-readable message"
}
```
Paginated list endpoints also include `meta`:
```json
{
  "success": true,
  "data": [],
  "meta": { "page": 1, "limit": 12, "total": 34, "totalPages": 3, "hasNext": true, "hasPrev": false }
}
```

**Error:**
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [ { "path": ["title"], "message": "Title must be at least 5 characters" } ]
}
```
`errors` (Zod issues) is returned on `422`. Prisma unique constraint conflicts (`P2002`) return `409` with a descriptive `message`.

### 1.4 Common HTTP Status Codes
| Code | Meaning |
|---|---|
| `200` | OK (also returned by `POST /inquiries` when appending a follow-up to an existing thread) |
| `201` | Created (register, property draft, favorite added, **first** inquiry, message, report, category, amenity) |
| `400` | Bad request / business rule violation (rejecting without remarks, submitting without photo, deleting a used category, self-suspension, suspending an admin, invalid listing transition, **closed inquiry thread**, buyer trying to set inquiry status to `RESPONDED`, **reporting own listing**, inactive category/amenity on listing) |
| `401` | Unauthenticated / invalid credentials / expired session |
| `403` | Forbidden (wrong role — e.g. non-buyer calling `POST /inquiries`, suspended account, non-owner edit, non-participant inquiry/conversation) |
| `404` | Resource not found (or listing is non-public and requester is neither owner nor admin) |
| `409` | Conflict (duplicate email, duplicate category/amenity name, **duplicate `PENDING` report** by the same user on the same property) |
| `422` | Zod validation failed |
| `429` | Rate limit exceeded (skipped when `NODE_ENV=test`) |

---

## 2. Property Object Shape

Returned by listing endpoints via `formatProperty`:

```json
{
  "id": "cuid...",
  "slug": "modern-family-house-jhamsikhel-lalitpur",
  "title": "Modern 4-Bedroom Family House in Jhamsikhel, Lalitpur",
  "description": "...",
  "province": "Bagmati",
  "district": "Lalitpur",
  "municipality": "Lalitpur Metropolitan City",
  "wardNumber": 3,
  "address": "Jhamsikhel, Lalitpur",
  "landmark": "Near Labim Mall",
  "priceNpr": 38500000,
  "negotiable": true,
  "areaValue": 3.5,
  "areaUnit": "AANA",
  "areaSqft": 1197.875,
  "roadAccess": true,
  "roadWidth": 20,
  "sellerContactName": "Ramesh Shrestha (DEMO)",
  "sellerContactPhone": "+977-9841234567",
  "sellerContactEmail": null,
  "status": "APPROVED",
  "isFeatured": true,
  "adminRemarks": null,
  "publishedAt": "2026-12-01T10:00:00.000Z",
  "viewCount": 120,
  "createdAt": "...",
  "updatedAt": "...",
  "category": { "id": "...", "name": "Residential House", "slug": "house", "type": "HOUSE" },
  "seller": {
    "id": "...",
    "fullName": "Ramesh Shrestha (DEMO SELLER)",
    "avatarUrl": null,
    "district": "Lalitpur",
    "memberSince": "...",
    "bio": null
  },
  "images": [ { "id": "...", "url": "/uploads/seed-1.jpg", "altText": "...", "isPrimary": true } ],
  "amenities": [ { "id": "...", "name": "Parking", "slug": "parking" } ],
  "houseDetail": { "bedrooms": 4, "bathrooms": 3, "...": "..." },
  "landDetail": null,
  "stats": { "favorites": 3, "inquiries": 1 }
}
```

> Decimal values (`priceNpr`, `areaValue`, `areaSqft`, `roadWidth`) are serialized as JSON numbers by `formatProperty` for clean frontend consumption. Relative `images[].url` values (`/uploads/...`) are resolved by the frontend using `NEXT_PUBLIC_UPLOAD_URL`.

---

## 3. Health

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Returns `{ "status": "ok", "service": "sridi-api", "version": "1.0.0" }` |

---

## 4. Authentication & Profile (`/auth`)

| Method | Path | Auth | Body / Params | Success Response |
|---|---|---|---|---|
| `POST` | `/auth/register` | Public (rate limited) | `{ email, password, fullName, role: "BUYER"\|"SELLER" (default BUYER), phone? }` | `201` `{ user }` + auth cookies |
| `POST` | `/auth/login` | Public (rate limited) | `{ email, password }` | `200` `{ user }` + auth cookies |
| `POST` | `/auth/refresh` | Refresh cookie | Empty body (reads `sridi_refresh` cookie) | `200` `{ user }` + rotated cookies |
| `POST` | `/auth/logout` | Public (revokes cookie if present) | Empty body | `200` `data: null`, clears cookies |
| `POST` | `/auth/forgot-password` | Public (rate limited) | `{ email }` | `200` `{ delivered, devResetUrl? }` (`devResetUrl` omitted in production) |
| `POST` | `/auth/reset-password` | Public (rate limited) | `{ token, password }` | `200` `data: null` (`400` if token used/expired) |
| `GET` | `/auth/me` | Auth | — | `200` `{ user }` |
| `GET` | `/auth/profile` | Auth | — | `200` `{ user }` |
| `PATCH` | `/auth/profile` | Auth | Partial `{ fullName?, phone?, province?, district?, municipality?, wardNumber?, address?, bio?, avatarUrl? }` — location cascade: `district` alone infers `province`; `province` alone clears an incompatible stored district; explicit mismatched `province` + `district` → **422** | `200` `{ user }` (`"Profile updated"`) |
| `POST` | `/auth/profile/avatar` | Auth | `multipart/form-data` field `avatar` (JPEG/PNG/WebP/AVIF, image size limits apply) | `200` `{ user }` (`profile.avatarUrl` set to `/uploads/...`; previous avatar file deleted from disk; `400` if missing/non-image) |
| `DELETE` | `/auth/profile/avatar` | Auth | — | `200` `{ user }` (`profile.avatarUrl` set to `null` and stored avatar file removed from disk) |
| `PATCH` | `/auth/change-password` | Auth | `{ currentPassword, newPassword }` | `200` `data: null` (clears cookies & revokes refresh tokens — sign in again) |

### Validation rules (Auth)
- **Password:** 8–72 characters, must contain at least one letter and one number (`/[A-Za-z]/` and `/[0-9]/`).
- **Email:** Valid email, trimmed, lowercased, max 160 chars.
- **fullName:** 2–120 characters. `role` cannot be `ADMIN` on self-registration (422 if supplied).

**`user` object shape:**
```json
{
  "id": "cm...",
  "email": "buyer@sridi.example",
  "role": "BUYER",
  "fullName": "Anish Karki (DEMO BUYER)",
  "isSuspended": false,
  "profile": { "id": "...", "userId": "...", "fullName": "Anish Karki (DEMO BUYER)", "phone": "+977-9861234567", "district": "Kathmandu", "province": "Bagmati", "...": "..." }
}
```

---

## 5. Public Catalog & Property Search

| Method | Path | Auth | Query / Params | Success Response |
|---|---|---|---|---|
| `GET` | `/properties` | Public (optionalAuth) | Query params below | `200` `Property[]` + `meta` |
| `GET` | `/properties/featured` | Public | — | `200` `Property[]` (up to 6 featured public listings) |
| `GET` | `/properties/recent` | Public | — | `200` `Property[]` (up to 6 latest published public listings) |
| `GET` | `/properties/locations` | Public | Query: `province?`, `district?` | `200` `{ provinces: string[7], districtsByProvince: Record<string, string[]> (77 districts), municipalities: string[] }` — municipalities from public listings narrowed by `province` and/or `district` (used for cascading filter suggestions) |
| `GET` | `/categories` | Public (optionalAuth) | Query: `?all=true` (ADMIN only) | `200` `Category[]` sorted by `sortOrder`, `name`. **By default returns only `isActive: true` rows.** `?all=true` includes inactive rows **only** when the caller's role is `ADMIN` (ignored for everyone else). |
| `GET` | `/amenities` | Public (optionalAuth) | Query: `?all=true` (ADMIN only) | `200` `Amenity[]` sorted by `name`. Returns only `isActive: true` unless caller is `ADMIN` and `?all=true` is passed. |
| `GET` | `/settings/public` | Public | — | `200` flat string object with public keys only: `siteName`, `contactEmail`, `contactPhone`, `officeAddress`, `disclaimer`, plus `supportHours`/`officeHours` when set. Non-public custom keys are never exposed. |
| `GET` | `/properties/:slugOrId` | Public (optionalAuth) | Path: unique `slug` or `id` | `200` `{ property, related, isFavorite }` |

### Query Parameters for `GET /properties`
| Parameter | Type | Default | Notes |
|---|---|---|---|
All filters combine with **AND** logic (only rows satisfying every supplied filter are returned). Invalid values or inverted ranges (`min > max`) return **`422 Validation failed`** with field-level `errors`.

| Parameter | Type | Default | Notes |
|---|---|---|---|
| `q` | string (max 120) | — | Case-insensitive substring match on `title`, `description`, `address`, `landmark`, `municipality`, `district`, `province` or category `name` |
| `category` | string (max 60) | — | Category **slug** (e.g., `house`, `land`, `apartment`, `commercial`). Combined with `type` via **AND** when both are given (never bypasses `type`) |
| `type` | enum `CategoryType` | — | `HOUSE`, `LAND`, `APARTMENT`, `COMMERCIAL` (case-insensitive, e.g. `type=land` accepted) |
| `province` | string | — | Province name (case-insensitive canonicalization, e.g. `bagmati` → `Bagmati`; trailing `" Province"` ignored) |
| `district` | string | — | District name; matches canonical names and common aliases (e.g. `Kavre` ↔ `Kavrepalanchok`, `Nawalparasi West` ↔ `Nawalpur`, `Parasi` ↔ `Nawalparasi East`). Combine with `province` for cascading province → district search |
| `municipality` | string | — | Case-insensitive partial match on `municipality` |
| `status` | `APPROVED` \| `RESERVED` \| `SOLD` | — | Public listing status filter (case-insensitive). Non-public statuses (`DRAFT`, `PENDING`, `REJECTED`) are rejected with **422** |
| `minPrice`, `maxPrice` | number ≥ 0 | — | NPR range (inclusive). `minPrice > maxPrice` → **422** |
| `minArea`, `maxArea` | number ≥ 0 | — | Area in **square feet** (inclusive) compared against `areaSqft`. Frontend converts Aana/Ropani/Paisa/Daam/Kattha/Bigha/Dhur/sq. m. selections to sq. ft. `minArea > maxArea` → **422** |
| `bedrooms` | integer ≥ 0 | — | Minimum bedrooms (`houseDetail.bedrooms >= value`) |
| `bathrooms` | integer ≥ 0 | — | Minimum bathrooms (`houseDetail.bathrooms >= value`) |
| `roadAccess` | `"true"` \| `"false"` | — | Filter by road access boolean |
| `parking` | `"true"` \| `"false"` | — | `"true"`: `houseDetail.parkingSpaces >= 1` **or** linked `parking` amenity. `"false"`: neither (`NOT` of that condition) |
| `furnishing` | `UNFURNISHED` \| `SEMI_FURNISHED` \| `FURNISHED` | — | House furnishing filter |
| `landUse` | `RESIDENTIAL` \| `COMMERCIAL` \| `AGRICULTURAL` \| `MIXED_USE` \| `INDUSTRIAL` | — | Matches `landDetail.landUseCategory` (plots with `landDetail`) |
| `roadType` | `BLACKTOP` \| `GRAVEL` \| `EARTH` \| `CONCRETE` | — | Matches `landDetail.roadType` road surface |
| `amenities` | string or string[] | — | Amenity **slugs**, comma-separated (`parking,electricity`), repeated (`amenities=parking&amenities=electricity`) or JSON array string. **ALL semantics**: every listed active amenity must be attached to the property |
| `listedAfter` | `YYYY-MM-DD` | — | `publishedAt >=` start of that date in **Nepal Standard Time (`+05:45`)**. Invalid calendar dates (e.g. `2026-02-30`) → **422** |
| `featured` | `"true"` \| `"false"` | — | `"true"` restricts to `isFeatured = true`; `"false"` (or omitted) applies no featured restriction |
| `sort` | enum | `newest` | `newest`, `oldest`, `price_asc`, `price_desc`, `area_desc`, `area_asc`, `popular` (most viewed: `viewCount DESC`) |
| `page` | integer ≥ 1 | `1` | Page number |
| `limit` | integer 1–48 | `12` | Page size |

### Visibility & Detail Rules (`GET /properties/:slugOrId`)
- Public visitors (and buyers/other sellers who are not the owner) only receive **200** when `status ∈ {APPROVED, RESERVED, SOLD}` and `deletedAt` is null. Otherwise they receive **404**.
- The listing's **owner** (`sellerId`) and **ADMIN** users can view detail in any non-deleted status (`DRAFT`, `PENDING`, `REJECTED`, etc.).
- View count increments on detail requests **except** when the requester is the listing's own seller.
- `related` contains up to 3 public listings sharing the same `district` or `categoryId` (excluding itself, ordered by `publishedAt` desc).
- Specific static routes `/properties/mine`, `/properties/seller/stats`, `/properties/featured`, `/properties/recent`, `/properties/locations` are registered **before** `/properties/:slugOrId` and therefore take precedence.
- The frontend cascades **province → district**: choosing a province filters district choices to that province's official districts (all 77 across 7 provinces), and picking a district on a district-only URL infers its province.

---

## 6. Seller Listing Management (`/properties`, SELLER or ADMIN)

All write/edit routes require `requireAuth` + `requireRole('SELLER', 'ADMIN')`, plus **ownership** (`assertCanAccessProperty`: listing must belong to `req.user.id` unless `req.user.role === 'ADMIN'`). Soft-deleted listings cannot be modified (`404`).

| Method | Path | Auth | Body / Content-Type | Success Response |
|---|---|---|---|---|
| `GET` | `/properties/mine` | SELLER/ADMIN | — | `200` `Property[]` for the **caller's own** listings (`deletedAt: null`, newest first) |
| `GET` | `/properties/seller/stats` | SELLER/ADMIN | — | `200` `{ DRAFT, PENDING, APPROVED, REJECTED, RESERVED, SOLD, total, inquiries, openInquiries, unreadMessages, unreadNotifications, totalViews }` (`openInquiries` counts `OPEN` inquiries received by the seller; unread counts exclude caller's own messages) |
| `POST` | `/properties` | SELLER/ADMIN | `multipart/form-data` (fields + `images` files) or JSON | `201` created `Property` (`status: "DRAFT"`, message `"Property draft created"`) |
| `PATCH` | `/properties/:id` | SELLER/ADMIN (owner) | Partial fields, `multipart/form-data` (new `images` appended) or JSON | `200` updated `Property` (`"Property updated"`) |
| `DELETE` | `/properties/:id` | SELLER/ADMIN (owner) | — | `200` `data: null` (soft delete: sets `deletedAt`) |
| `POST` | `/properties/:id/submit` | SELLER/ADMIN (owner) | Empty body | `200` `{ status: "PENDING" }` |
| `PATCH` | `/properties/:id/status` | SELLER/ADMIN (owner) | `{ status, remarks? }` | `200` `{ status }` |
| `PUT` | `/properties/:id/images/order` | SELLER/ADMIN (owner) | `{ imageIds: string[] }` (must contain every existing image ID exactly once) | `200` updated `Property` (index 0 gets `isPrimary: true`) |
| `DELETE` | `/properties/:id/images/:imageId` | SELLER/ADMIN (owner) | — | `200` updated `Property` (remaining images re-indexed `sortOrder` from 0 and first promoted to `isPrimary: true`; `403` non-owner, `404` unknown image) |

### Property Create/Update Fields (`propertyBaseSchema`)
| Field | Required (create) | Rules |
|---|:---:|---|
| `title` | Yes | 5–180 chars. Slug auto-generated from title + unique suffix. |
| `description` | Yes | 20–5000 chars |
| `categoryId` | Yes | Existing **active** `PropertyCategory.id` (`400` if category does not exist or `isActive` is `false`) |
| `province`, `district`, `municipality` | Yes | `province` must be one of Nepal's 7 provinces and `district` must belong to that province (`422` on mismatch). Canonicalizes case/aliases (e.g. `Kavre` → `Kavrepalanchok`). `municipality` 2–100 chars. On `PATCH`, changing only one is validated against the stored counterpart (`422` if they conflict) |
| `wardNumber` | No | Integer 1–100 |
| `address` | Yes | 3–255 chars |
| `landmark` | No | Max 180 chars |
| `priceNpr` | Yes | Positive number ≤ 1,000,000,000,000 (coerces numeric strings) |
| `negotiable` | No (default `false`) | Boolean or `"true"`/`"false"`/`"1"`/`"0"`/`"yes"`/`"on"` |
| `areaValue` | Yes | Positive number ≤ 1,000,000 |
| `areaUnit` | Yes | `AANA`, `PAISA`, `DAAM`, `ROPANI`, `BIGHA`, `KATTHA`, `DHUR`, `SQFT`, `SQM` |
| `roadAccess` | No (default `true`) | Booleanish |
| `roadWidth` | No | Number 0–200 (ft) |
| `sellerContactName` | Yes | 2–120 chars |
| `sellerContactPhone` | Yes | 6–30 chars |
| `sellerContactEmail` | No | Valid email or `""` (stored as `null`) |
| `amenityIds` | No | JSON array of strings `["id1","id2"]`, array, or comma-separated string (`"id1,id2"`). IDs are deduplicated; any inactive/non-existent amenity ID causes `400`. |
| `houseDetail` | No | Object or **JSON string** (for multipart) — see below |
| `landDetail` | No | Object or **JSON string** (for multipart) — see below |
| `images` (multipart field) | Needed before submit | JPEG/PNG/WebP/AVIF only; max 10 files, 5 MB each. First uploaded image becomes primary. |

> **Auto-created details on create:** `houseDetail` record is automatically created for categories of type `HOUSE`, `APARTMENT`, or `COMMERCIAL` (using `houseDetail` payload or `{}` defaults); `landDetail` is created for `LAND` categories. On update, supplied `houseDetail` / `landDetail` are upserted. Area changes recompute `areaSqft` automatically.

### `houseDetail` Object
`{ bedrooms?, bathrooms?, kitchens?, livingRooms?, floors? (0–50 integers), builtUpAreaSqft? (0–1,000,000), parkingSpaces? (0–100, default 0), furnishingStatus?: "UNFURNISHED"|"SEMI_FURNISHED"|"FURNISHED", waterSupply?, electricity?, drainage?, internet?, gardenOrBalcony? (booleans) }`

### `landDetail` Object
`{ landShape? (max 60 chars), roadType?: "BLACKTOP"|"GRAVEL"|"EARTH"|"CONCRETE", waterAvailability? (boolean), electricityAvailability? (boolean), landUseCategory?: "RESIDENTIAL"|"COMMERCIAL"|"AGRICULTURAL"|"MIXED_USE"|"INDUSTRIAL" }`

### Multipart Example
```bash
curl -X POST http://localhost:8000/api/v1/properties \
  -b "sridi_access=<token>" \
  -F "title=Spacious Family House in Lalitpur" \
  -F "description=A well maintained family house with garden and parking near the main road." \
  -F "categoryId=<houseCategoryId>" \
  -F "province=Bagmati" -F "district=Lalitpur" -F "municipality=Lalitpur Metropolitan City" \
  -F "address=Jawalakhel" -F "priceNpr=18500000" -F "areaValue=4" -F "areaUnit=AANA" \
  -F "sellerContactName=Ram Shrestha" -F "sellerContactPhone=9800000001" \
  -F 'houseDetail={"bedrooms":4,"bathrooms":3,"parkingSpaces":1}' \
  -F 'amenityIds=["<amenityId1>","<amenityId2>"]' \
  -F "images=@front.jpg" -F "images=@kitchen.jpg"
```

### Status Change Rules (`PATCH /properties/:id/status`)
Allowed target statuses for sellers: `RESERVED`, `SOLD`, `DRAFT` (use `/submit` to move to `PENDING`; only admin review sets `APPROVED` or `REJECTED`).

| Current status | Allowed next status |
|---|---|
| `APPROVED` | `RESERVED`, `SOLD`, `DRAFT` |
| `RESERVED` | `SOLD`, `DRAFT` |
| `SOLD` | `DRAFT` |
| `DRAFT`, `PENDING`, `REJECTED` | None via this endpoint (`400` — submit/review workflows apply) |

### Submit Rules (`POST /properties/:id/submit`)
- Only from `DRAFT` or `REJECTED` (`400` otherwise).
- Requires at least one photo (`400` `"Add at least one photograph before submitting for approval"` otherwise).
- Sets `status = PENDING`, clears `adminRemarks`, records `PropertyStatusHistory`.

---

## 7. Interactions: Favorites, Inquiries, Chat, Notifications & Reports

All endpoints in this section require `Auth` (`requireAuth` on the entire interaction router).

### Favorites
| Method | Path | Body | Success Response | Notes |
|---|---|---|---|---|
| `GET` | `/favorites` | — | `200` `Property[]` | Caller's saved non-deleted properties (any status that still exists; public listings in practice) |
| `POST` | `/favorites/:propertyId` | Empty body | `201` `{ isFavorite: true }` or `200` `{ isFavorite: false }` | Toggles favorite. Property must be public (`APPROVED`/`RESERVED`/`SOLD`), else `404`. |

### Inquiries
There is **one inquiry thread per `(propertyId, buyerId)`** pair, enforced by a database unique constraint (`@@unique([propertyId, buyerId])`) and a 1:1 `Conversation` (`Conversation.inquiryId` unique).

| Method | Path | Auth | Body / Query | Success Response | Notes |
|---|---|---|---|---|---|
| `POST` | `/inquiries` | **`BUYER` only** | `{ propertyId, message }` (`message` 5–2000 chars) | **New thread:** `201` `{ inquiry, conversation, firstMessage, message, isExisting: false }`<br/>**Existing open/responded thread:** `200` `{ inquiry, conversation, firstMessage, message, isExisting: true }` | Unauthenticated → `401`; SELLER or ADMIN caller → `403`. Property must be public (`APPROVED`/`RESERVED`/`SOLD`, else `404`).<br/>• First inquiry: creates `Inquiry` (`OPEN`), 1:1 `Conversation`, first `Message` and seller `NEW_INQUIRY` notification in one transaction.<br/>• Re-sending on an existing non-closed thread **appends a `Message`** to the same conversation, sets `status = 'OPEN'`, and creates a `"Buyer follow-up inquiry"` `NEW_INQUIRY` notification for the seller (`isExisting: true`).<br/>• If the thread is `CLOSED`: returns **`400`** (`"This inquiry thread is closed. Reopen it from your messages or inquiries to continue."`). Reopen first via `PATCH /inquiries/:id/status` with `{ "status": "OPEN" }`.<br/>• Seller notifications link to `/dashboard/seller/messages?conversation=<conversationId>`.<br/>• Concurrent double-submits racing on the unique key automatically fall back to appending to the winning thread. |
| `GET` | `/inquiries` | Auth | `?as=buyer` or `?as=seller` | `200` `Inquiry[]` | Defaults to `seller` for SELLER role and `buyer` otherwise; BUYER cannot request `as=seller` (ignored → `buyer`). Includes `property` (`id, title, slug, priceNpr, status`, first image), `buyer` and `seller` (`id, email, profile{ fullName, phone }`), and `conversation: { id, lastMessageAt, _count: { messages } }` where `_count.messages` is the count of **unread messages not sent by the caller**. Ordered by `updatedAt` desc. |
| `PATCH` | `/inquiries/:id/status` | Auth (participant) | `{ status: "OPEN"\|"RESPONDED"\|"CLOSED" }` | `200` updated inquiry (with `conversation: { id }`) | See permission matrix below. Setting the same status is a no-op returning `200` (`"Inquiry status unchanged"`). Changing to `CLOSED` (or reopening `CLOSED → OPEN`) creates a `SYSTEM` notification for the **other** participant with link `/dashboard/{seller\|buyer}/messages?conversation=<id>` and emits realtime updates. |

**Inquiry status permissions (`PATCH /inquiries/:id/status`):**
| Caller | Allowed target statuses | Disallowed / errors |
|---|---|---|
| Listing seller (`inquiry.sellerId`) or `ADMIN` | `OPEN`, `RESPONDED`, `CLOSED` | — |
| Owning buyer (`inquiry.buyerId`) | `OPEN`, `CLOSED` (close & reopen) | `RESPONDED` → **`400`** `"Buyers can only close or reopen an inquiry"` |
| Anyone else (even an authenticated user on another inquiry) | — | **`403`** `"You are not a participant in this inquiry"`; unknown id → `404` |

### Conversations & Messages
| Method | Path | Body | Success Response | Notes |
|---|---|---|---|---|
| `GET` | `/conversations` | — | `200` `ConversationSummary[]` | Caller is buyer or seller (`ADMIN` sees all), ordered by `lastMessageAt` desc. Each item: `{ id, inquiryId, propertyId, buyerId, sellerId, property: { id, title, slug, priceNpr, status, images (1) }, buyer: { id, email, role, profile{fullName,phone,avatarUrl} }, seller: {...}, inquiry: { id, status, message, createdAt, updatedAt }, inquiryStatus, lastMessage (latest Message with sender, or null), unreadCount (unread messages from others), lastMessageAt, createdAt }`. |
| `GET` | `/conversations/:id/messages` | — | `200` `{ conversation, messages }` | Participant or `ADMIN` only (`403` otherwise; `404` if missing). `conversation` is the rich relation object (`property`, `buyer`, `seller`, `inquiry` — does **not** carry `unreadCount`); `messages` sorted oldest first with `sender` (`id, email, role, profile{fullName,phone}`). |
| `POST` | `/conversations/:id/messages` | `{ body }` (`1`–`3000` chars) | `201` created `Message` object (with `sender`) | Participant or `ADMIN`. **`400` if parent inquiry status is `CLOSED`** (`"This conversation is closed. Reopen the inquiry to send a new message."`). Updates `lastMessageAt`. Seller send sets inquiry `status = RESPONDED`; buyer send sets `status = OPEN`; admin send leaves inquiry status unchanged. Creates `NEW_MESSAGE` notification for the other participant linking to `/dashboard/{buyer\|seller}/messages?conversation=<id>`. Emits `message:new`, `conversation:update`, `inquiry:update` and `notification:new`. |
| `POST` | `/conversations/:id/read` | Empty body | `200` `{ conversationId, markedRead }` | Marks all unread messages **not sent by the caller** as `isRead = true` (`markedRead` = number updated). Emits `conversation:update` to both participants and `messages:read` (`{ conversationId, readerId, readAt }`) to the conversation room and both users' personal rooms so unread badges clear and senders see live read receipts. |

### Notifications
| Method | Path | Body | Success Response | Notes |
|---|---|---|---|---|
| `GET` | `/notifications` | — | `200` `{ items, unread }` | `items`: latest 50 notifications for the caller (newest first). `unread`: **total** unread count in the database for the caller (not just within the 50 returned). Notification object: `{ id, userId, type, title, body, link, isRead, createdAt }`. |
| `PATCH` | `/notifications/read-all` | Empty body | `200` `data: null` | Marks all caller's notifications read; emits `{ type: 'SYNC' }` via `notification:new` to the caller's personal room so other open tabs refresh. |
| `PATCH` | `/notifications/:id/read` | Empty body | `200` `data: null` | Marks specific notification read (scoped to caller); emits `{ type: 'SYNC' }` via `notification:new`. |

**Notification `type` values and typical `link` targets:**
| `type` | Recipient | `link` |
|---|---|---|
| `NEW_INQUIRY` | Seller (new inquiry or buyer follow-up) | `/dashboard/seller/messages?conversation=<id>` |
| `NEW_MESSAGE` | Other chat participant | `/dashboard/{buyer\|seller}/messages?conversation=<id>` |
| `LISTING_APPROVED` / `LISTING_REJECTED` | Seller on admin review | `/dashboard/seller/properties` (reviewProperty emits the full notification object on `notification:new`) |
| `REPORT_RECEIVED` | All active, non-suspended admins | `/dashboard/admin/reports` |
| `REPORT_RESOLVED` | Original reporter on admin review | `/dashboard/seller/settings` (seller reporter) or `/dashboard/buyer/settings` (buyer/other); `body` includes `adminRemark` when provided |
| `SYSTEM` | Other participant on close/reopen, or status messages | `/dashboard/{buyer\|seller}/messages?conversation=<id>` (falls back to `.../inquiries` if no conversation) |

### Reports & Buyer Stats
| Method | Path | Body | Success Response | Notes |
|---|---|---|---|---|
| `POST` | `/reports` | `{ propertyId, reason, details? }` | `201` `PropertyReport` (`status: "PENDING"`) | Property must be public (`404` otherwise). **Own listing → `400`** `"You cannot report your own property"`. **Existing `PENDING` report by the same user on the same property → `409`** `"You already have a pending report for this property. Administrators are reviewing it."` (Once reviewed, a user may report again.) `reason`: `INCORRECT_PRICE`, `MISLEADING_PHOTOS`, `DUPLICATE_PROPERTY`, `SUSPICIOUS_ADVERTISEMENT`, `INAPPROPRIATE_CONTENT`, `OTHER`. `details` max 2000 chars. Creates `REPORT_RECEIVED` notifications for all active non-suspended admins (link `/dashboard/admin/reports`) and emits `notification:new` to each admin's personal room. |
| `GET` | `/reports/mine` | — | `200` `PropertyReport[]` | Caller's submitted reports (newest first) including `property: { id, title, slug }` and `adminRemark`, `status`, `reason`, `details`, `createdAt`. |
| `GET` | `/buyer/stats` | — | `200` `{ favorites, inquiries, openInquiries, unreadMessages, unreadNotifications }` | Counters scoped to `req.user.id` (`openInquiries` = inquiries with status `OPEN` or `RESPONDED`; `unreadMessages` counts unread messages from others in the caller's buyer conversations). |

### Socket.IO Realtime
- **Connect URL:** `http://localhost:8000` (server origin, without `/api/v1`; default Socket.IO path `/socket.io`).
- **Auth:** Requires `sridi_access` cookie on the handshake (`withCredentials: true` in client socket options). Server verifies JWT signature/expiry and that the user exists with `isActive: true`, `isSuspended: false`, `deletedAt: null`. Missing/invalid cookie → connection rejected with `Error('Unauthorized')`. Browser clients must pass an allowed `Origin` matching `CLIENT_URL`.
- **Automatic room membership:** Every authenticated socket automatically joins its personal room **`user:<userId>`**. No client call is needed to receive personal notifications or participant-level updates.
- **Client → Server events:**
  - `conversation:join` with `conversationId` (**string**) — joins room `conversation:<id>` only if the conversation exists and caller is its buyer, seller or `ADMIN` (silently ignored otherwise).
  - `conversation:leave` with `conversationId` (**string**) — leaves `conversation:<id>`.
- **Server → Client events:**
  | Event | Room target(s) | Payload | When emitted |
  |---|---|---|---|
  | `message:new` | `conversation:<id>` **and** `user:<buyerId>`, `user:<sellerId>` (Socket.IO deduplicates sockets in multiple rooms → delivered once per socket) | Full `Message` object with `sender` | New inquiry first message, buyer follow-up inquiry, or `POST /conversations/:id/messages` |
  | `conversation:update` | `user:<buyerId>`, `user:<sellerId>` | `{ updatedAt: string }` | New message, mark read, or inquiry status change (refresh conversation list ordering/unread badges) |
  | `inquiry:update` | `user:<buyerId>`, `user:<sellerId>` | Updated `Inquiry` object (or `{ updatedAt }`) | Inquiry created/followed-up or status changed |
  | `messages:read` | `conversation:<id>` and `user:<buyerId>`, `user:<sellerId>` | `{ conversationId, readerId, readAt }` | `POST /conversations/:id/read` |
  | `notification:new` | `user:<recipientId>` | Full `Notification` record (`{ id, userId, type, title, body, link, isRead, createdAt }`) — or `{ type: 'SYNC' }` on mark-read | New inquiry, new message, listing review decision, report received, report resolved, thread close/reopen, notification marked read |

> **Frontend integration:** `frontend/src/lib/realtime.tsx` (`RealtimeProvider` + `useSocket()`) maintains one socket per signed-in user, joins conversation rooms for the open thread (rejoining on reconnect), debounces React Query cache invalidations (`150 ms`), updates message read-receipt caches directly on `messages:read`, shows Sonner toast notifications with an "Open" deep-link action (skipping `NEW_MESSAGE` toasts for the thread currently open on screen and `SYNC` pings), and attempts `POST /auth/refresh` once per 60s if a socket handshake fails with `Unauthorized` before reconnecting. Individual panels also poll every 15–30s as a resilience fallback.

---

## 8. Admin Endpoints (`/admin`)

Every route below requires `requireAuth` and `requireRole('ADMIN')` (anonymous → `401`, BUYER/SELLER → `403`). Mutating admin actions write `AdminActivityLog` records.

### Dashboard, Activity Logs & Settings
| Method | Path | Body / Query | Success Response |
|---|---|---|---|
| `GET` | `/admin/stats` | — | `200` `{ totalUsers, buyers, sellers, totalListings, pending, approved, rejected, sold, totalInquiries, openReports, statusBreakdown: { DRAFT, PENDING, APPROVED, ... }, recentLogs: [8 latest logs with admin email & profile name] }` |
| `GET` | `/admin/activity-logs` | `?page=1&limit=25` (limit max 100) | `200` `AdminActivityLog[]` (with `admin` info, `metadata` JSON) + `meta` |
| `GET` | `/admin/settings` | — | `200` flat object `{ "siteName": "...", "contactEmail": "...", ... }` |
| `PATCH` | `/admin/settings` | `{ settings: { [key: string]: string } }` | `200` the saved key/value object (`"Settings saved"`, upserted transactionally, logged as `UPDATE_SETTINGS`) |

> **Admin settings validation (`422` on failure):** 1–50 keys per update; values must be strings ≤ 2000 chars. Keys must match `/^[a-zA-Z][a-zA-Z0-9_]{1,60}$/` and not be reserved (`constructor`, etc.). `siteName` must be 2–120 chars; `contactEmail` must be a valid email (or empty string); `contactPhone` ≤ 30 chars. Public feed `/settings/public` only exposes the allowlisted public keys.

### User Management
| Method | Path | Body / Query | Success Response | Notes |
|---|---|---|---|---|
| `GET` | `/admin/users` | `?page=1&limit=20&role=BUYER\|SELLER\|ADMIN&q=<search>` | `200` `User[]` (with `profile`, `_count: { properties, buyerInquiries }`, no `passwordHash`) + `meta` (limit max 50) | `q` matches email or profile `fullName`. Excludes soft-deleted users. |
| `PATCH` | `/admin/users/:id/status` | `{ isSuspended: boolean, reason? (max 255) }` | `200` `{ isSuspended }` (`"User suspended"` / `"User reactivated"`) | Cannot suspend self (`400`), cannot suspend an ADMIN (`400`), `404` if user missing. On suspend: revokes all refresh tokens and stores `suspensionReason`; on reactivate: clears `suspensionReason`. |

### Property Moderation & Featured Listings
| Method | Path | Body / Query | Success Response | Notes |
|---|---|---|---|---|
| `GET` | `/admin/properties` | `?page=1&limit=15&status=ALL\|DRAFT\|PENDING\|APPROVED\|REJECTED\|RESERVED\|SOLD` | `200` `Property[]` + `meta` (limit max 48) | All non-deleted properties. `status` omitted or `ALL` means no status filter. |
| `GET` | `/admin/approvals` | — | `200` `Property[]` | `PENDING` listings ordered oldest first (FIFO review queue). |
| `PATCH` | `/admin/properties/:id/review` | `{ status: "APPROVED"\|"REJECTED", remarks? (max 1000) }` | `200` updated `Property` | `APPROVED` requires ≥ 1 image (`400`); `REJECTED` requires non-empty `remarks` (`400`). Transaction updates property (`publishedAt` set on approve), status history, `LISTING_APPROVED`/`LISTING_REJECTED` notification (link `/dashboard/seller/properties`) and audit log. Emits `notification:new` (full notification object) to the seller's personal room. |
| `PATCH` | `/admin/properties/:id/feature` | `{ isFeatured: boolean }` | `200` `{ isFeatured }` | Only `APPROVED` listings can be featured (`400` otherwise). |

### Categories & Amenities
| Method | Path | Body | Success Response | Notes |
|---|---|---|---|---|
| `POST` | `/admin/categories` | `{ name (2–80), type: HOUSE\|LAND\|APARTMENT\|COMMERCIAL, description? (≤500), icon? (≤60), sortOrder? (int ≥0, default 0), isActive? (bool, default true) }` | `201` `Category` | Unique `slug` auto-generated from `name` (deduplicated with suffix). |
| `PATCH` | `/admin/categories/:id` | Any subset of category fields | `200` `Category` | Updates only the fields explicitly supplied (`name`, `type`, `description`, `icon`, `sortOrder`, `isActive`). `slug` is **never** changed by rename so public URLs (`/houses`, `/properties?category=house`) stay stable. Passing `""` for `description` or `icon` clears them. |
| `DELETE` | `/admin/categories/:id` | — | `200` `data: null` | **`400` `"Cannot delete a category with properties (including archived listings)"`** if **any** property row (even soft-deleted/archived ones) references it. Deactivate (`isActive: false`) instead. |
| `POST` | `/admin/amenities` | `{ name (2–80), description? (≤255), isActive? (default true) }` | `201` `Amenity` | Unique `slug` auto-generated from `name`. |
| `PATCH` | `/admin/amenities/:id` | Subset of amenity fields | `200` `Amenity` | Updates only supplied fields (`name`, `description`, `isActive`); `slug` never changes. |
| `DELETE` | `/admin/amenities/:id` | — | `200` `data: null` | Deleting amenity cascades its `PropertyAmenity` links. |

> Note: Category and amenity PATCH endpoints use `.partial()` validation schemas; omitted fields remain unchanged on the database record.

### Reports & Inquiry Oversight
| Method | Path | Body / Query | Success Response | Notes |
|---|---|---|---|---|
| `GET` | `/admin/reports` | `?status=PENDING\|REVIEWED\|DISMISSED\|ACTION_TAKEN` (or `ALL`/omitted) | `200` `PropertyReport[]` (up to 100, newest first, with `property`, `reporter`, `reviewedBy`) | Filtered by report status. |
| `PATCH` | `/admin/reports/:id` | `{ status: "REVIEWED"\|"DISMISSED"\|"ACTION_TAKEN", adminRemark? (≤1000) }` | `200` updated `PropertyReport` | Sets `reviewedById`, `reviewedAt`, writes `REVIEW_REPORT` audit log, and creates + emits `REPORT_RESOLVED` notification to the reporter (link `/dashboard/seller/settings` if reporter is a seller, else `/dashboard/buyer/settings`; body includes `adminRemark` when provided). Reporter sees it in realtime, notifications panel and **My reports**. |
| `GET` | `/admin/inquiries` | — | `200` `Inquiry[]` (up to 100, newest first, with property title/slug, buyer & seller summary) | Read-only platform-wide inquiry oversight. |

---

## 9. Example Session Flow (cURL with Cookie Jar)

```bash
# 1. Login as admin and save HTTP-only cookies
curl -c cookies.txt -X POST http://localhost:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@sridi.example","password":"Admin@123"}'

# 2. Fetch admin dashboard stats with saved cookie
curl -b cookies.txt http://localhost:8000/api/v1/admin/stats

# 3. Refresh session when access token expires (rotates refresh cookie)
curl -b cookies.txt -c cookies.txt -X POST http://localhost:8000/api/v1/auth/refresh

# 4. Logout
curl -b cookies.txt -c cookies.txt -X POST http://localhost:8000/api/v1/auth/logout
```
