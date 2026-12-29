# Sridi Real Estate Management System — System Architecture & Design

**Project:** Sridi Real Estate Management System  
**Level:** TU BCA Final Year Project  
**Architecture Style:** Three-tier client–server architecture with RESTful JSON API, role-based access control, transactional relational persistence and WebSocket notifications  
**Primary Brand:** Sridi (text wordmark `SRIDI`)

> **Scope & legal notice:** Sridi is a property discovery and listing management platform. Administrative approval verifies completeness of listing submissions for marketplace display — it is **not** legal verification of land ownership, title deed (`lalpurja`) authentication, or land transfer registration. Official ownership transfer must always be completed through the relevant government land revenue office (*Malpot* / Land Registration Office) in Nepal.

---

## 1. Introduction

### 1.1 Problem Statement
Property buyers and sellers in Nepal commonly rely on classified posts, social media groups and informal agents where listing quality, price transparency and seller accountability vary widely. Land area is quoted in heterogeneous traditional units (Ropani–Aana–Paisa–Daam in the hills and Bigha–Kattha–Dhur in the Terai), making comparison difficult. Buyers lack structured communication channels and recourse for misleading advertisements, while there is no single moderation workflow for property listings.

### 1.2 Objectives
1. Provide a centralized, branded marketplace (**Sridi**) for houses, apartments, commercial properties and land across Nepal.
2. Separate privileges cleanly among three roles — **Admin**, **Seller** and **Buyer** — using server-enforced role-based access control.
3. Enforce a disciplined listing approval lifecycle (`DRAFT → PENDING → APPROVED / REJECTED`, plus `RESERVED` and `SOLD`) so unreviewed listings never appear publicly.
4. Normalize all Nepalese and metric area units into square feet for accurate searching, sorting and side-by-side comparison.
5. Support direct buyer–seller communication through inquiries, conversation threads, notifications and live Socket.IO message events.
6. Give administrators catalog management (categories, amenities), featured listing curation, user suspension, report moderation, platform settings and a complete audit log.

### 1.3 Scope and Feasibility
- **Technical feasibility:** Uses mature open-source frameworks (Next.js 15, Express, Prisma ORM, MySQL) that run on standard development hardware and XAMPP.
- **Economic feasibility:** Entire stack uses open-source libraries with zero licensing cost; deployment requires one application server and one MySQL instance.
- **Operational feasibility:** Role-specific dashboards and guided forms reduce training effort; seeded demonstration accounts allow immediate evaluation.

---

## 2. Three-Tier System Architecture

```mermaid
flowchart TB
    subgraph Client["Presentation Tier — Browser (Port 3000)"]
        UI["Next.js 15 App Router (TypeScript, React 19)<br/>Tailwind CSS + shadcn/ui + Lucide"]
        RQ["TanStack Query v5<br/>Server-state cache & mutations"]
        FORM["React Hook Form + Zod<br/>Client-side form validation"]
        AX["Axios Client (withCredentials)<br/>Auto token refresh on HTTP 401"]
        RT["RealtimeProvider + useSocket()<br/>Socket.IO client · Query cache sync · Toasts"]
        UI --> RQ
        UI --> FORM
        RQ --> AX
        FORM --> AX
        RT -->|"Invalidates caches & patches read state"| RQ
        IMG["next/image optimizer"] -->|"Fetches image URLs"| UPSTATIC
    end

    subgraph Server["Application Tier — Node.js + Express API (Port 8000)"]
        direction TB
        SEC["Security Middleware<br/>Helmet · CORS · Cookie Parser · Rate Limiters<br/>XSS script-tag sanitizer"]
        ROUTES["Routers under /api/v1<br/>/auth · /properties · /categories · /amenities<br/>/inquiries · /conversations · /favorites · /notifications<br/>/reports · /buyer/stats · /admin"]
        MW["Middleware Pipeline<br/>Multer (image upload) → Zod validate →<br/>requireAuth → requireRole (RBAC)"]
        CTRL["Controllers<br/>auth · user · property · interaction · admin"]
        SVC["Services<br/>authService · tokenService · propertyService<br/>emailService (Nodemailer) · auditService"]
        IO["Socket.IO Server<br/>Cookie-authenticated rooms: user:&lt;id&gt; (auto-join)<br/>and conversation:&lt;id&gt; (verified join)"]
        STATIC["Static File Handler<br/>GET /uploads/* (cross-origin enabled)"]
        ERR["Centralized Error Handler<br/>AppError · ZodError (422) · Prisma P2002 (409)"]

        SEC --> ROUTES --> MW --> CTRL --> SVC
        SVC --> IO
        CTRL -. throws .-> ERR
    end

    subgraph Data["Data Tier"]
        DB[("MySQL 8 / MariaDB<br/>Database: sridi_real_estate<br/>20 normalized tables")]
        FS[("Filesystem Volume<br/>backend/uploads/<br/>Uploaded & seed images")]
        SMTP["SMTP Mail Server (optional)<br/>Password reset links"]
    end

    AX -->|"HTTPS/HTTP JSON<br/>/api/v1/* + HTTP-only cookies"| SEC
    RT -.->|"WebSocket / polling transport<br/>sridi_access cookie"| IO
    SVC -->|"Prisma Client<br/>Parameterized SQL"| DB
    MW -->|"Writes validated images"| FS
    SVC -->|"sendEmail (reset link)"| SMTP
    UPSTATIC["Static uploads endpoint"] --- FS
    SEC --> STATIC
```

### 2.1 Architectural Separation of Concerns
- **Frontend (`frontend/`)**: Implements all public pages and role workspaces as App Router pages under `src/app/`, composing reusable components (`components/` — including shared `messages-inbox.tsx`, `notifications-panel.tsx`, `my-reports-panel.tsx` used across role dashboards — and `components/admin/`) and a typed Axios client (`lib/api.ts`). Authentication state is exposed through React Context (`lib/auth-context.tsx`), which calls `/auth/me` on load and refreshes expired access tokens automatically via an Axios response interceptor. `RealtimeProvider` (`lib/realtime.tsx`, mounted inside `AuthProvider` in `components/providers.tsx`) maintains one cookie-authenticated Socket.IO connection per signed-in user and keeps TanStack Query caches synchronized in real time.
- **Backend (`backend/`)**: Follows a layered structure:
  - `routes/` — maps HTTP verbs and paths to middleware + controller handlers.
  - `middleware/` — cross-cutting concerns (`auth.ts` for JWT verification and RBAC, `validate.ts` for Zod body/query validation, `upload.ts` for Multer storage rules, `security.ts` for rate limiting, `error.ts` for uniform errors).
  - `controllers/` — HTTP request/response orchestration and authorization checks at the record level (e.g., only the owning seller or an admin can edit a listing).
  - `services/` — reusable domain logic (`authService`, `propertyService`, `tokenService`, `emailService`, `auditService`) and transactional database operations (`prisma.$transaction`).
  - `validators/` & `utils/` — Zod schemas, slug generation, Nepalese area conversions and response envelope helpers.

---

## 3. Role Model and Permission Matrix

| Capability | Anonymous | Buyer | Seller | Admin |
|---|:---:|:---:|:---:|:---:|
| Browse public properties (`APPROVED`, `RESERVED`, `SOLD`) | ✓ | ✓ | ✓ | ✓ |
| View public categories and amenities | ✓ | ✓ | ✓ | ✓ |
| Register (`BUYER` or `SELLER` role only) / Login / Reset password | ✓ | ✓ | ✓ | ✓ |
| Update own profile, change own password | — | ✓ | ✓ | ✓ |
| Save favorites, compare, track recently viewed | — | ✓ | ✓ (favorites API) | — |
| Start a property inquiry (`POST /inquiries`, new or follow-up) | — | ✓ (BUYER only) | — (`403`; can reply in inbox) | — (`403`; oversight via `/admin/inquiries`) |
| Chat in own inquiry conversations / close or reopen own threads | — | ✓ (`OPEN`/`CLOSED`; `RESPONDED` → 400) | ✓ (`OPEN`/`RESPONDED`/`CLOSED`) | ✓ (all statuses; view all threads) |
| Report a public listing (not own; at most one `PENDING` per user/property) | — | ✓ | ✓ (not own listing) | ✓ (not own listing) |
| Create/edit/delete own listings & submit for approval | — | — | ✓ (owner only) | ✓ |
| Mark own approved listing `RESERVED` / `SOLD` / `DRAFT` | — | — | ✓ (owner only) | ✓ |
| Review & approve/reject listings, feature listings | — | — | — | ✓ |
| Manage categories and amenities | — | — | — | ✓ |
| Suspend/reactivate non-admin users | — | — | — | ✓ |
| Moderate property reports | — | — | — | ✓ |
| View all inquiries, activity logs and platform settings | — | — | — | ✓ |
| Update platform settings | — | — | — | ✓ |

> Registration only accepts `role: 'BUYER'` or `role: 'SELLER'` (validated by Zod enum) — self-registration as `ADMIN` is impossible. Administrator accounts are created directly via seed or database administration.

---

## 4. Use Case Diagram

```mermaid
flowchart LR
    Guest(["Guest / Anonymous"])
    Buyer(["Buyer"])
    Seller(["Seller"])
    Admin(["Administrator"])

    subgraph Sridi["Sridi Real Estate Management System"]
        UC1(["Browse & filter listings"])
        UC2(["View property details"])
        UC3(["Register / Login / Reset password"])
        UC4(["Update profile & password"])
        UC5(["Save favorites & compare"])
        UC6(["Send inquiry & chat"])
        UC7(["Report a property"])
        UC8(["Manage notifications"])
        UC9(["Create / edit / delete draft listing"])
        UC10(["Submit listing for approval"])
        UC11(["Mark listing reserved or sold"])
        UC12(["Review & approve/reject listings"])
        UC13(["Feature listings"])
        UC14(["Manage users (suspend/reactivate)"])
        UC15(["Manage categories & amenities"])
        UC16(["Moderate property reports"])
        UC17(["Monitor inquiries & activity logs"])
        UC18(["Configure platform settings"])
    end

    Guest --- UC1
    Guest --- UC2
    Guest --- UC3

    Buyer --- UC3
    Buyer --- UC4
    Buyer --- UC5
    Buyer --- UC6
    Buyer --- UC7
    Buyer --- UC8
    Buyer --- UC1
    Buyer --- UC2

    Seller --- UC3
    Seller --- UC4
    Seller --- UC8
    Seller --- UC9
    Seller --- UC10
    Seller --- UC11
    Seller --- UC6

    Admin --- UC3
    Admin --- UC12
    Admin --- UC13
    Admin --- UC14
    Admin --- UC15
    Admin --- UC16
    Admin --- UC17
    Admin --- UC18
    Admin --- UC9
    Admin --- UC6
```

---

## 5. Data Flow Diagrams (DFD)

### 5.1 DFD Level 0 — Context Diagram

```mermaid
flowchart LR
    Guest(["Guest"]) -->|"Search / filter requests"| SYS["Sridi Real Estate<br/>Management System"]
    SYS -->|"Public listings & property details"| Guest

    Buyer(["Buyer"]) -->|"Credentials, favorites,<br/>inquiries, messages, reports"| SYS
    SYS -->|"Auth cookies, listings,<br/>chat messages, notifications"| Buyer

    Seller(["Seller"]) -->|"Credentials, listing drafts,<br/>images, submit/status updates"| SYS
    SYS -->|"Own listings, review remarks,<br/>inquiries, notifications"| Seller

    Admin(["Administrator"]) -->|"Review decisions, catalog CRUD,<br/>suspensions, report actions, settings"| SYS
    SYS -->|"Queues, reports, user lists,<br/>stats, audit logs"| Admin

    SYS <-->|"Reads / writes records"| DB[("MySQL Database")]
    SYS <-->|"Stores / serves photos"| FS[("Uploads Storage")]
    SYS -->|"Password reset email"| EMAIL["Email Service (SMTP)"]
```

### 5.2 DFD Level 1 — Major Subsystems

```mermaid
flowchart TB
    subgraph Ext["External Entities"]
        G(["Guest"])
        B(["Buyer"])
        S(["Seller"])
        A(["Admin"])
    end

    P1["1.0<br/>Authentication &<br/>Profile Management"]
    P2["2.0<br/>Property Listing &<br/>Search Subsystem"]
    P3["3.0<br/>Approval & Moderation<br/>Subsystem"]
    P4["4.0<br/>Communication &<br/>Notification Subsystem"]
    P5["5.0<br/>Catalog & Platform<br/>Configuration"]

    D1[("D1: Users & Tokens")]
    D2[("D2: Properties, Images,<br/>House/Land Details, Status History")]
    D3[("D3: Categories & Amenities")]
    D4[("D4: Inquiries, Conversations,<br/>Messages, Notifications, Favorites, Reports")]
    D5[("D5: Admin Activity Logs &<br/>Platform Settings")]

    G -->|"Register / Login / Forgot password"| P1
    B -->|"Profile update, change password"| P1
    S --> P1
    P1 --> D1
    P1 -->|"HTTP-only JWT cookies"| G
    P1 -->|"HTTP-only JWT cookies"| B
    P1 -->|"HTTP-only JWT cookies"| S

    G -->|"Search filters"| P2
    S -->|"Create / edit / upload photos / status"| P2
    P2 --> D2
    P2 --> D3
    P2 -->|"Public APPROVED/RESERVED/SOLD results"| G
    P2 -->|"Seller's own listings"| S

    S -->|"Submit for approval"| P3
    A -->|"Approve / reject with remarks,<br/>feature, suspend, review report"| P3
    P3 --> D2
    P3 --> D1
    P3 --> D4
    P3 --> D5

    B -->|"Inquiry, favorite, report"| P4
    S -->|"Reply message, inquiry status"| P4
    P4 --> D4
    P4 -->|"Realtime socket event + notifications"| B
    P4 -->|"New inquiry notification"| S

    A -->|"Category/amenity CRUD,<br/>settings update"| P5
    P5 --> D3
    P5 --> D5
    P5 --> D4
```

### 5.3 DFD Level 2 — Property Approval Process (Process 3.0)

```mermaid
flowchart LR
    S(["Seller"]) -->|"1. Submit listing"| SUB["3.1 Validate submission<br/>(DRAFT or REJECTED + ≥1 image)"]
    SUB -->|"2. Read images/status"| DBP[("Properties & Images")]
    SUB -->|"3. Update status to PENDING<br/>+ insert PropertyStatusHistory"| DBP
    DBP --> QUE["3.2 Build Pending Queue<br/>(oldest first, with seller & images)"]
    A(["Administrator"]) -->|"4. Open review queue"| QUE
    A -->|"5. Decision: APPROVED or REJECTED<br/>(remarks required for REJECTED)"| DEC["3.3 Execute Review Transaction"]
    DEC -->|"6. Update Property.status,<br/>adminRemarks, publishedAt"| DBP
    DEC -->|"7. Insert status history"| DBH[("PropertyStatusHistory")]
    DEC -->|"8. Insert notification<br/>(LISTING_APPROVED / LISTING_REJECTED)"| DBN[("Notifications")]
    DEC -->|"9. Insert audit log<br/>(APPROVE_PROPERTY / REJECT_PROPERTY)"| DBA[("AdminActivityLog")]
    DBN -->|"10. Notify decision & remarks"| S
```

---

## 6. Database Design (Entity-Relationship Model)

The schema is normalized to Third Normal Form (3NF):
- **1NF:** Atomic columns only; multi-valued attributes (images, amenities, messages) are in child tables.
- **2NF:** All non-key attributes depend on the whole primary key (composite-key junction tables `PropertyAmenity` and `Favorite` contain no non-key columns besides timestamp).
- **3NF:** No transitive dependencies — seller profile data lives in `UserProfile`, category details in `PropertyCategory`, amenity details in `Amenity`, and type-specific attributes are separated into `HouseDetail` (1:1 with `Property`, nullable) and `LandDetail` (1:1 with `Property`, nullable) to avoid sparse columns.

### 6.1 Full Entity-Relationship Diagram (Matches `prisma/schema.prisma`)

```mermaid
erDiagram
    User ||--|| UserProfile : "has profile"
    User ||--o{ RefreshToken : "owns sessions"
    User ||--o{ PasswordResetToken : "requests resets"
    User ||--o{ Property : "lists as seller"
    User ||--o{ Favorite : "saves"
    User ||--o{ Inquiry : "buys (buyerId)"
    User ||--o{ Inquiry : "receives (sellerId)"
    User ||--o{ Conversation : "participant buyer"
    User ||--o{ Conversation : "participant seller"
    User ||--o{ Message : "sends"
    User ||--o{ Notification : "receives"
    User ||--o{ PropertyReport : "files (reporterId)"
    User ||--o{ PropertyReport : "reviews (reviewedById)"
    User ||--o{ PropertyStatusHistory : "changes status"
    User ||--o{ AdminActivityLog : "performs action"
    User ||--o{ PlatformSetting : "updates"

    PropertyCategory ||--o{ Property : "classifies"
    Property ||--o{ PropertyImage : "has photos"
    Property ||--o| HouseDetail : "house specs (1:1)"
    Property ||--o| LandDetail : "land specs (1:1)"
    Property ||--o{ PropertyAmenity : "has amenity links"
    Amenity ||--o{ PropertyAmenity : "linked to properties"
    Property ||--o{ Favorite : "favorited by"
    Property ||--o{ Inquiry : "subject of"
    Property ||--o{ Conversation : "discussed in"
    Property ||--o{ PropertyReport : "reported by"
    Property ||--o{ PropertyStatusHistory : "audit of states"
    Inquiry ||--o| Conversation : "opens (1:1)"
    Conversation ||--o{ Message : "contains"

    User {
        string id PK
        string email UK
        string passwordHash
        Role role
        boolean isActive
        boolean isSuspended
        string suspensionReason
        datetime lastLoginAt
        datetime createdAt
        datetime updatedAt
        datetime deletedAt
    }
    UserProfile {
        string id PK
        string userId FK "unique"
        string fullName
        string phone
        string province
        string district
        string municipality
        int wardNumber
        string address
        string bio
        string avatarUrl
        datetime createdAt
        datetime updatedAt
    }
    RefreshToken {
        string id PK
        string userId FK
        string tokenHash UK
        datetime expiresAt
        datetime revokedAt
        datetime createdAt
    }
    PasswordResetToken {
        string id PK
        string userId FK
        string tokenHash UK
        datetime expiresAt
        datetime usedAt
        datetime createdAt
    }
    PropertyCategory {
        string id PK
        string name UK
        string slug UK
        CategoryType type
        string description
        string icon
        int sortOrder
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }
    Property {
        string id PK
        string sellerId FK
        string categoryId FK
        string title
        string slug UK
        string description
        string province
        string district
        string municipality
        int wardNumber
        string address
        string landmark
        decimal priceNpr
        boolean negotiable
        decimal areaValue
        AreaUnit areaUnit
        decimal areaSqft
        boolean roadAccess
        decimal roadWidth
        string sellerContactName
        string sellerContactPhone
        string sellerContactEmail
        ListingStatus status
        boolean isFeatured
        string adminRemarks
        datetime publishedAt
        int viewCount
        datetime createdAt
        datetime updatedAt
        datetime deletedAt
    }
    HouseDetail {
        string id PK
        string propertyId FK "unique"
        int bedrooms
        int bathrooms
        int kitchens
        int livingRooms
        int floors
        decimal builtUpAreaSqft
        int parkingSpaces
        FurnishingStatus furnishingStatus
        boolean waterSupply
        boolean electricity
        boolean drainage
        boolean internet
        boolean gardenOrBalcony
        datetime createdAt
        datetime updatedAt
    }
    LandDetail {
        string id PK
        string propertyId FK "unique"
        string landShape
        RoadType roadType
        boolean waterAvailability
        boolean electricityAvailability
        LandUseCategory landUseCategory
        datetime createdAt
        datetime updatedAt
    }
    PropertyImage {
        string id PK
        string propertyId FK
        string url
        string altText
        int sortOrder
        boolean isPrimary
        datetime createdAt
    }
    Amenity {
        string id PK
        string name UK
        string slug UK
        string description
        boolean isActive
        datetime createdAt
    }
    PropertyAmenity {
        string propertyId PK "composite PK, FK"
        string amenityId PK "composite PK, FK"
    }
    Favorite {
        string userId PK "composite PK, FK"
        string propertyId PK "composite PK, FK"
        datetime createdAt
    }
    Inquiry {
        string id PK
        string propertyId FK "unique with buyerId"
        string buyerId FK "unique with propertyId"
        string sellerId FK
        string message
        InquiryStatus status
        datetime createdAt
        datetime updatedAt
    }
    Conversation {
        string id PK
        string inquiryId FK "unique"
        string propertyId FK
        string buyerId FK
        string sellerId FK
        datetime lastMessageAt
        datetime createdAt
    }
    Message {
        string id PK
        string conversationId FK
        string senderId FK
        string body
        boolean isRead
        datetime createdAt
    }
    Notification {
        string id PK
        string userId FK
        NotificationType type
        string title
        string body
        string link
        boolean isRead
        datetime createdAt
    }
    PropertyReport {
        string id PK
        string propertyId FK
        string reporterId FK
        ReportReason reason
        string details
        ReportStatus status
        string adminRemark
        string reviewedById FK
        datetime reviewedAt
        datetime createdAt
        datetime updatedAt
    }
    PropertyStatusHistory {
        string id PK
        string propertyId FK
        string changedById FK
        ListingStatus fromStatus
        ListingStatus toStatus
        string remarks
        datetime createdAt
    }
    AdminActivityLog {
        string id PK
        string adminId FK
        string action
        string entityType
        string entityId
        json metadata
        datetime createdAt
    }
    PlatformSetting {
        string id PK
        string key UK
        json value
        string description
        string updatedById FK
        datetime updatedAt
    }
```

### 6.2 Enum Types (`prisma/schema.prisma`)

| Enum | Values |
|---|---|
| `Role` | `ADMIN`, `SELLER`, `BUYER` |
| `ListingStatus` | `DRAFT`, `PENDING`, `APPROVED`, `REJECTED`, `RESERVED`, `SOLD` |
| `CategoryType` | `HOUSE`, `LAND`, `APARTMENT`, `COMMERCIAL` |
| `AreaUnit` | `AANA`, `PAISA`, `DAAM`, `ROPANI`, `BIGHA`, `KATTHA`, `DHUR`, `SQFT`, `SQM` |
| `FurnishingStatus` | `UNFURNISHED`, `SEMI_FURNISHED`, `FURNISHED` |
| `RoadType` | `BLACKTOP`, `GRAVEL`, `EARTH`, `CONCRETE` |
| `LandUseCategory` | `RESIDENTIAL`, `COMMERCIAL`, `AGRICULTURAL`, `MIXED_USE`, `INDUSTRIAL` |
| `ReportReason` | `INCORRECT_PRICE`, `MISLEADING_PHOTOS`, `DUPLICATE_PROPERTY`, `SUSPICIOUS_ADVERTISEMENT`, `INAPPROPRIATE_CONTENT`, `OTHER` |
| `ReportStatus` | `PENDING`, `REVIEWED`, `DISMISSED`, `ACTION_TAKEN` |
| `InquiryStatus` | `OPEN`, `RESPONDED`, `CLOSED` |
| `NotificationType` | `LISTING_APPROVED`, `LISTING_REJECTED`, `NEW_INQUIRY`, `NEW_MESSAGE`, `REPORT_RECEIVED`, `REPORT_RESOLVED`, `SYSTEM` |

### 6.3 Indexing and Referential Integrity
- Composite indexes on `Property(status, deletedAt)`, `Property(province, district, status)`, `Property(categoryId, status)`, `Property(sellerId, status)`, `Property(isFeatured, status)`, and single-column indexes on `priceNpr`, `areaSqft` and `createdAt` support public search, sort and admin filter queries.
- Composite unique primary keys on `Favorite(userId, propertyId)` and `PropertyAmenity(propertyId, amenityId)` prevent duplicate favorites and duplicate amenity tags at the database engine level.
- `Inquiry` has `@@unique([propertyId, buyerId])` (`Inquiry_propertyId_buyerId_key`) and `Conversation.inquiryId` is `@unique`. Together these guarantee **at most one inquiry thread and one conversation per buyer per property**, even under concurrent submissions (P2002 races are caught and redirected to append on the winning thread).
- `onDelete: Cascade` is configured for dependent child records (profile, tokens, images, house/land details, amenities links, favorites, inquiries, conversations, messages, reports, status history, notifications). Seller `Property`, `Inquiry` buyer/seller and `Message` sender relations restrict hard-deleting users who own such records, while application-level **soft delete** (`deletedAt` timestamp) preserves history for listings and accounts.

---

## 7. Listing Status State Machine

```mermaid
stateDiagram-v2
    [*] --> DRAFT : Seller creates listing

    DRAFT --> PENDING : Seller submits<br/>(requires >= 1 photo)
    REJECTED --> PENDING : Seller resubmits after edits<br/>(requires >= 1 photo)

    PENDING --> APPROVED : Admin approves<br/>(requires >= 1 photo)
    PENDING --> REJECTED : Admin rejects<br/>(remarks required)

    APPROVED --> RESERVED : Seller marks reserved
    APPROVED --> SOLD : Seller marks sold
    APPROVED --> DRAFT : Seller unpublishes to draft

    RESERVED --> SOLD : Seller completes sale
    RESERVED --> DRAFT : Seller returns to draft

    SOLD --> DRAFT : Seller re-lists (re-enters draft,<br/>requires re-approval for public view)

    note right of APPROVED
        Publicly visible (APPROVED, RESERVED, SOLD).
        Guests can view, buyers can favorite & inquire.
    end note
    note right of DRAFT
        Not publicly visible.
        Only seller, admin can view detail.
        Public requests receive 404.
    end note
    note right of PENDING
        Not publicly visible (404 to guests).
        Appears in Admin Approval Queue.
    end note
    note right of REJECTED
        Not publicly visible.
        Seller sees adminRemarks & notification.
    end note

    DRAFT --> [*] : Soft delete (deletedAt set)
    REJECTED --> [*] : Soft delete
    SOLD --> [*] : Soft delete
```

### State Transition Rules
- **Ownership check:** `assertCanAccessProperty` verifies `sellerId === req.user.id` (or `role === 'ADMIN'`). Non-owners receive `403 Forbidden`.
- **Submission (`DRAFT`/`REJECTED → PENDING`):** Clears `adminRemarks`, inserts `PropertyStatusHistory`.
- **Approval:** Sets `status = APPROVED`, `publishedAt = now()`, saves `adminRemarks` (if any), creates status history, seller notification (`LISTING_APPROVED`) and `AdminActivityLog` entry inside a single transaction.
- **Rejection:** Requires non-empty `remarks` (HTTP 400 otherwise), sets `status = REJECTED`, `publishedAt = null`, notifies seller with `LISTING_REJECTED` and logs the action.
- **Soft delete:** Sets `deletedAt`; soft-deleted properties are excluded from all lists and detail lookups.

---

## 8. Sequence Diagrams

### 8.1 Authentication, Cookie Session & Token Refresh

```mermaid
sequenceDiagram
    autonumber
    actor U as User (Browser)
    participant F as Next.js Frontend (Axios)
    participant A as Express API (/api/v1/auth)
    participant DB as MySQL (Prisma)

    U->>F: Submit login (email, password)
    F->>A: POST /auth/login (JSON)
    A->>DB: findFirst(user by email, deletedAt null)
    DB-->>A: User record (passwordHash)
    A->>A: bcrypt.compare(password, passwordHash)
    alt Invalid credentials or suspended
        A-->>F: 401 Invalid email/password (or 403 suspended)
        F-->>U: Show error toast
    else Valid
        A->>DB: Insert RefreshToken (SHA-256 hash, 7d expiry)
        A-->>F: 200 { success, data: { user } } + Set-Cookie:<br/>sridi_access (15m, HTTP-only), sridi_refresh (7d, HTTP-only)
        F-->>U: Store user in AuthContext, redirect to role dashboard
    end

    Note over U,DB: Later: access token expires (15 minutes)
    F->>A: GET /api/v1/admin/stats (cookie sridi_access)
    A-->>F: 401 Session expired. Please refresh your session.
    F->>A: POST /auth/refresh (cookie sridi_refresh)
    A->>DB: Verify tokenHash exists, not revoked, not expired; mark revokedAt
    A->>DB: Insert new RefreshToken (rotation)
    A-->>F: 200 { user } + rotated sridi_access & sridi_refresh cookies
    F->>A: Retry original GET /api/v1/admin/stats
    A-->>F: 200 { success, data: stats }
```

### 8.2 Listing Creation and Approval Workflow

```mermaid
sequenceDiagram
    autonumber
    actor S as Seller
    actor A as Administrator
    actor B as Public Visitor
    participant F as Next.js Frontend
    participant API as Express API
    participant DB as MySQL Database

    S->>F: Fill Add Property form (area 4 Aana, houseDetail, etc.)
    F->>F: React Hook Form + Zod client validation
    F->>API: POST /properties (multipart: fields + images + houseDetail JSON)
    API->>API: requireAuth + requireRole('SELLER','ADMIN') + Multer + Zod validate
    API->>DB: Create Property (status DRAFT, areaSqft = 4*342.25 = 1369),<br/>HouseDetail, PropertyAmenity, PropertyImage, PropertyStatusHistory
    API-->>F: 201 Created (DRAFT property)
    S->>API: POST /properties/:id/submit
    API->>DB: Transaction: status -> PENDING + status history
    API-->>S: 200 Listing submitted for approval

    B->>API: GET /properties/:slug (anonymous)
    API-->>B: 404 Property not found (PENDING not public)

    A->>API: GET /admin/approvals
    API-->>A: 200 Pending listings (includes seller listing)
    A->>API: PATCH /admin/properties/:id/review { status: 'APPROVED' }
    API->>DB: Transaction: Property(APPROVED, publishedAt) + StatusHistory +<br/>Notification(LISTING_APPROVED) + AdminActivityLog(APPROVE_PROPERTY)
    API-->>A: 200 Property approved
    B->>API: GET /properties/:slug
    API-->>B: 200 { property, related, isFavorite } (publicly visible)
```

### 8.3 Inquiry, Chat, Notification and Report Flow

```mermaid
sequenceDiagram
    autonumber
    actor B as Buyer
    actor S as Seller
    actor A as Administrator
    participant API as Express API
    participant DB as MySQL Database
    participant IO as Socket.IO (user:<id> & conversation:<id> rooms)

    Note over B,IO: Every signed-in browser connects one socket with sridi_access cookie;<br/>server auto-joins each socket to user:<userId>.
    B->>API: POST /inquiries { propertyId, message } (BUYER only)
    API->>API: requireAuth + requireRole('BUYER'); public property; not closed
    alt First inquiry for (propertyId, buyerId)
        API->>DB: $transaction: Inquiry(OPEN) + Conversation(1:1) + first Message + Notification(NEW_INQUIRY)
        API-->>B: 201 { inquiry, conversation, firstMessage, message, isExisting: false }
    else Existing non-CLOSED thread
        API->>DB: $transaction: append Message + Conversation.lastMessageAt + Inquiry(OPEN) + Notification(NEW_INQUIRY follow-up)
        API-->>B: 200 { ..., isExisting: true } (same conversationId)
    else Thread is CLOSED
        API-->>B: 400 Thread closed (reopen first)
    end
    API->>IO: emit message:new, conversation:update, inquiry:update + notification:new to user:<sellerId>
    IO-->>S: Live toast with "Open" -> /dashboard/seller/messages?conversation=<id> (no room join needed)

    S->>IO: Emit conversation:join(conversationId) (server verifies buyer/seller/admin)
    S->>API: POST /conversations/:id/messages { body: reply }
    API->>DB: Transaction: Message + lastMessageAt + Inquiry(RESPONDED) + Notification(NEW_MESSAGE to buyer)
    API->>IO: Emit message:new to conversation room + both user rooms (deduped) + notification:new to buyer
    API-->>S: 201 Message
    IO-->>B: Live message + notification:new (link /dashboard/buyer/messages?conversation=<id>)

    B->>API: POST /conversations/:id/read
    API->>DB: updateMany messages where senderId != buyer -> isRead = true
    API->>IO: emit messages:read { conversationId, readerId, readAt } + conversation:update
    IO-->>S: Sender's ticks change from "Sent" to "Read"

    Note over B,S: Close/reopen via PATCH /inquiries/:id/status: CLOSED blocks both<br/>POST /inquiries and POST /conversations/:id/messages (400) until reopened (OPEN).

    B->>API: POST /reports { propertyId, reason, details } (not own; no pending duplicate)
    API->>DB: PropertyReport(PENDING) + REPORT_RECEIVED notifications to all active admins
    API->>IO: notification:new to each admin's user:<adminId> room
    IO-->>A: Live alert -> /dashboard/admin/reports
    A->>API: PATCH /admin/reports/:id { status, adminRemark }
    API->>DB: Update report + REPORT_RESOLVED notification + audit log (transaction)
    API->>IO: notification:new to reporter's user:<reporterId> room
    IO-->>B: Reporter notified -> link /dashboard/buyer/settings (My reports shows adminRemark)
```

### 8.4 Inquiry Thread State Machine & Socket.IO Delivery Model

#### Inquiry status state machine
```mermaid
stateDiagram-v2
    [*] --> OPEN : Buyer sends first inquiry (201, isExisting=false)
    OPEN --> OPEN : Buyer sends follow-up via POST /inquiries (200, isExisting=true) or chat message
    OPEN --> RESPONDED : Seller sends chat reply or PATCH status
    RESPONDED --> OPEN : Buyer replies or sends follow-up
    OPEN --> CLOSED : Buyer, seller or admin closes
    RESPONDED --> CLOSED : Seller or admin closes
    CLOSED --> OPEN : Buyer (reopen), seller or admin reopens<br/>(SYSTEM notification sent to other participant)
    note right of CLOSED
        Chat sending AND POST /inquiries
        both return HTTP 400 while CLOSED.
        Buyers cannot set RESPONDED (400).
    end note
```

#### Socket.IO room and event design
- **Connection authentication (`backend/src/config/socket.ts`):** `io.use` middleware parses `sridi_access` from `socket.handshake.headers.cookie`, verifies the JWT and loads the user from MySQL with `isActive: true, isSuspended: false, deletedAt: null`. Failures call `next(new Error('Unauthorized'))`. CORS origins come from `clientOrigins` (`CLIENT_URL` split on commas) with `credentials: true`.
- **Two-level room topology:**
  1. **Personal rooms `user:<userId>`** — joined automatically on connection. Used for all notifications (`notification:new`), list-level change signals (`conversation:update`, `inquiry:update`), plus mirrored chat events (`message:new`, `messages:read`). This ensures a seller browsing `/dashboard/seller/properties` (never having opened the chat) still receives live notifications, unread badges and inbox updates.
  2. **Conversation rooms `conversation:<conversationId>`** — joined only on explicit client `conversation:join` with a string `conversationId`, after the server verifies the conversation exists and the user is its buyer, seller or `ADMIN` (non-participants are silently ignored). Left via `conversation:leave`.
- **Exactly-once socket delivery:** `emitNewMessage` and `emitMessagesRead` target `io.to('conversation:<id>').to('user:<buyerId>').to('user:<sellerId>')` in a single chain. Socket.IO deduplicates recipients belonging to multiple target rooms, so a socket inside both the conversation room and its personal user room receives each event **exactly once**.
- **Why emit both room and user events?** Room events serve clients currently inside a thread; personal-room mirroring guarantees delivery when sockets reconnect or UI navigates between dashboard sections. All events are idempotent triggers for cache synchronization.
- **Client bridge (`frontend/src/lib/realtime.tsx`):**
  - Exposes `RealtimeProvider` (wraps the app inside `AuthProvider` and provides the `Socket` via React context) and `useSocket(): Socket | null` (used by `MessagesInbox` to emit `conversation:join`/`conversation:leave` and rejoin on `connect`).
  - Coalesces event bursts (`message:new`, `inquiry:update`, `conversation:update`, `notification:new`) into a **150 ms debounced batch** of `queryClient.invalidateQueries` calls across chat, inquiry, notification, stats and moderation keys (inactive queries are not refetched, so other-role stats keys never cause `403` requests).
  - Applies `messages:read` directly to `['messages', conversationId]` query data (`isRead: true` for messages where `senderId !== readerId`) for instant tick updates.
  - Toast policy: shows Sonner toasts with an `Open` router action for `NEW_INQUIRY`, `NEW_MESSAGE` (suppressed while the linked conversation is currently open on screen), `REPORT_RECEIVED` (admin role only), `REPORT_RESOLVED`, `LISTING_APPROVED`, `LISTING_REJECTED` and `SYSTEM`. `{ type: 'SYNC' }` pings only refresh query caches and never toast.
  - Session resilience: on `connect_error` with message `'Unauthorized'`, attempts `POST /auth/refresh` at most once per 60 seconds and reconnects on success; REST polling (15s inbox, 25s notifications, 30s my-reports/badges) remains active as a fallback.

---

## 9. Security Architecture

1. **Password storage:** Passwords are hashed with `bcryptjs` using a cost factor of **12**. Password hashes are never included in API responses (`publicUser` returns only `id`, `email`, `role`, `fullName`, `isSuspended`, `profile`).
2. **Token design & cookie security:**
   - Access tokens are JWTs signed with `JWT_ACCESS_SECRET` (`15m` expiry) containing `{ sub, email, role, type: 'access' }`.
   - Refresh tokens are JWTs (`7d` expiry) with a unique `jti`. Only the **SHA-256 hash** is persisted in `RefreshToken` — raw tokens never touch the database.
   - Cookies `sridi_access` and `sridi_refresh` are set with `httpOnly: true` (inaccessible to JavaScript/XSS), `sameSite: 'lax'`, `path: '/'`, and `secure: true` in production (`NODE_ENV=production`).
   - Refresh tokens are **rotated** on every `/auth/refresh` call (previous token marked `revokedAt`); reuse of a revoked token fails. Logout revokes the refresh token and clears cookies.
   - Authorization middleware also supports `Authorization: Bearer <token>` for API testing tools such as Postman/Supertest.
3. **Role-based and record-level access control:**
   - `requireAuth` re-queries the database on every protected request (`isActive`, `isSuspended`, `deletedAt`), so suspending a user blocks them immediately even before token expiry.
   - `requireRole('ADMIN')` guards every `/admin/*` endpoint; `requireRole('SELLER', 'ADMIN')` guards listing write endpoints.
   - Record ownership checks prevent sellers from viewing or editing another seller's drafts or non-public listings (returns 404 on detail for unauthorized users to avoid leaking existence, 403 on edits).
4. **Password reset flow:** Single-use random JWT tokens valid for 30 minutes, stored by SHA-256 hash in `PasswordResetToken`. Resetting a password marks `usedAt` and **revokes all active refresh tokens** for that user. `forgot-password` returns a generic message to prevent account enumeration (and only returns `devResetUrl` outside production). Changing password while logged in also revokes refresh tokens and clears cookies.
5. **HTTP & network hardening:**
   - `helmet` sets security headers with `crossOriginResourcePolicy: { policy: 'cross-origin' }` so frontend `<img>` tags on port 3000 can load `/uploads` from port 8000.
   - CORS allows `CLIENT_URL` with `credentials: true`.
   - Rate limiting: `apiRateLimiter` (300 req / 15 min per IP), `authRateLimiter` (20 req / 15 min on login/register/forgot/reset), `writeRateLimiter` (30 writes / min). Rate limiters are disabled only in `NODE_ENV=test` so automated suites run deterministically.
6. **Input validation & XSS protection:**
   - Every mutating endpoint validates bodies with Zod schemas (length bounds, regex email/password rules, numeric coercion and enum checks). Invalid input returns `422 Unprocessable Entity` with structured `errors`.
   - Middleware recursively strips `<script>...</script>` blocks from string request bodies.
   - Prisma ORM uses parameterized queries — raw SQL interpolation is never used for user input (preventing SQL injection).
7. **File upload security:** Multer restricts uploads to JPEG/PNG/WebP/AVIF MIME types and `.jpg/.jpeg/.png/.webp/.avif` extensions, caps count (`MAX_UPLOAD_FILES = 10`) and size (`MAX_UPLOAD_SIZE_MB = 5` MB), and stores files under random cryptographic filenames (`timestamp-12hex.ext`) so user-supplied filenames cannot cause path traversal. On failed property creation, uploaded files are removed from disk.

---

## 10. Nepalese Area Unit Normalization Design

Sellers think and advertise in local units (Ropani, Aana, Kattha), whereas cross-region search and comparison need one canonical dimension. Sridi stores **both**:

- `areaValue` (`Decimal(12,4)`) + `areaUnit` (`AreaUnit`) — exactly what the seller entered and wants displayed (`4 Aana`, `5 Kattha`).
- `areaSqft` (`Decimal(14,4)`) — computed server-side by `toSquareFeet(areaValue, areaUnit)` and rounded to 4 decimal places.

Formula: `areaSqft = round4(areaValue × SQFT_PER_UNIT[areaUnit])`.

- Filtering parameters `minArea` and `maxArea` on `GET /properties` compare against `areaSqft` (square feet), and sorting options `area_asc` / `area_desc` sort on `areaSqft`. Advanced Search provides an area-unit selector (`SQFT_PER_UNIT` for Aana, Ropani, Paisa, Daam, Kattha, Bigha, Dhur, sq. m., sq. ft.) that converts user input to square feet before querying and converts back when URL params round-trip. Listings store `areaSqft` server-side via `toSquareFeet` and detail/compare pages display both original and sq. ft. figures.

### Province → District Cascading & Search Semantics

- `src/utils/locations.ts` (backend) and `frontend/src/lib/nepal-locations.ts` (frontend) define the single source of truth for Nepal's **7 provinces and all 77 official districts** (Gorkha in Gandaki, Chitwan in Bagmati, Nawalpur in Gandaki / Nawalparasi East in Lumbini, Rukum East in Lumbini / Rukum West in Karnali), plus a shared alias map (`Kavre` → `Kavrepalanchok`, `Nawalparasi West` → `Nawalpur`, `Parasi` → `Nawalparasi East`, province-aware bare `Nawalparasi`/`Rukum`).
- Every location picker (filter bar, home hero search, seller property form, account settings) uses province-first cascading dropdowns: district `<Select>` is disabled until a province is selected and lists only that province's districts; changing province clears district (and stale municipality suggestions). URL `district` params infer province when only a district is supplied.
- Listing create/update validates the pair with `validateLocationPair` (HTTP `422` on province/district mismatch) so searches on `(province, district)` never return cross-province anomalies.
- `buildPropertyWhere` composes all predicates in Prisma `AND` so `category` and `type` intersect (a mismatched category can never bypass a locked `type` on `/lands` or `/houses`), `amenities` uses per-slug `AND` `some` clauses (all selected amenities required), `parking` checks both `parkingSpaces` and the `parking` amenity symmetrically, and `listedAfter` resolves midnight in Nepal Standard Time (`+05:45`). `propertyQuerySchema` rejects inverted price/area ranges, non-public statuses and impossible calendar dates with HTTP `422`.

---

## 11. Non-Functional Requirements

| Category | Implementation in Sridi |
|---|---|
| Performance | Server pagination (`limit` max 48), database indexes on filter/sort columns, `Promise.all` for parallel count+data queries, TanStack Query caching & invalidation, Next.js static prerendering of public pages and optimized `next/image` delivery. |
| Usability | Consistent deep-green/white/gold design language, text wordmark `SRIDI` with gold underline accent, sidebar navigation per role, breadcrumb/back navigation, loading skeletons, empty states with call-to-action, Sonner toast feedback, Nepalese unit labels, FAQ & Help pages. |
| Reliability | Multi-step writes (status transitions, inquiry+conversation+first message, report resolution, settings upserts, refresh rotation) wrapped in `prisma.$transaction` so partial writes cannot corrupt state. |
| Maintainability | Strict TypeScript (`tsc --noEmit` passes on both packages), modular controllers/services/routes, shared Zod validation, Prisma schema migrations (`20261227160616_init`, `20261229093000_inquiry_unique_property_buyer`), Vitest suites isolated to `sridi_test`. |
| Portability | Runs directly on Windows XAMPP + Node or any local MySQL 8 / MariaDB 10.5+ instance with `prisma migrate deploy` and the idempotent seed script — no containers required. |

---

## 12. Limitations and Future Scope

### Current Limitations
1. **No automated title deed verification:** As stated in platform disclaimers, admin approval is a content/completeness review, not a government land-registry verification.
2. **Map integration:** Property location is represented by structured address fields (province, district, municipality, ward, street/landmark) and text description; an interactive GIS map (e.g., Leaflet/OpenStreetMap) is a future enhancement.
3. **Email delivery:** In development without SMTP configuration, password reset links are logged to the server console and returned as `devResetUrl` in the JSON response. Production deployment requires SMTP credentials (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`).
4. **Single-instance Socket.IO state:** Socket.IO authenticates sockets from the access cookie, maintains in-memory `user:<id>` and `conversation:<id>` rooms, and emits realtime messages/notifications/read receipts (with REST polling fallbacks in the UI). Horizontal scaling across multiple Node instances would require a Redis adapter (`@socket.io/redis-adapter`).
5. **Recently viewed / comparison state:** Recently viewed history is kept client-side (localStorage), which is device-specific.
6. **Payments / escrow:** Sridi intentionally excludes online payment collection because Nepalese land transactions are executed through legal banking and government registration channels.

### Future Scope
- Integration with online land records / municipality e-governance APIs (where publicly authorized) for lalpurja cross-check flags.
- Interactive maps with ward-level filtering and nearby amenities (schools, hospitals, roads).
- Push notifications and SMS alerts (Nepal-based SMS gateways such as Sparrow SMS) in addition to email and in-app notifications.
- Mortgage affordability calculator and price-trend analytics per municipality.
- Multi-language interface (Nepali `नेपाली` and English) and multi-currency display.
- Formal KYC document workflow for verified seller badges (distinct from listing approval).
