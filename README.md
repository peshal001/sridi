# Sridi Real Estate

Sridi is a real estate listing and management platform for Nepal. The browser interface uses plain HTML, CSS, and JavaScript. A JavaScript Express server provides the API, MySQL access, authentication, uploads, and live message events.

## Run the whole app

Requirements: Node.js 20 or newer and MySQL 8 / MariaDB 10.5 or newer.

1. Start MySQL.
2. Import `database.sql` using phpMyAdmin or the MySQL command line. It creates `sridi_real_estate` and all tables.
3. Open `config.js` and set `DATABASE_URL` for your MySQL user. Replace both JWT secrets with long random values before using a shared or public server.
4. From this project folder, run:

   ```powershell
   npm install
   npm run db:generate
   npm run db:seed
   npm start
   ```

5. Open `http://localhost:8000`.

The site, API, uploaded photos, and realtime socket all use the same server and port. Use `npm run dev` as the same local start command.

For an existing database, apply [`migrations/2026-12-31-inquiry-contact-approval.sql`](migrations/2026-12-31-inquiry-contact-approval.sql) and [`migrations/2026-12-31-nepali-account-names.sql`](migrations/2026-12-31-nepali-account-names.sql) once before starting the updated server. New buyer contact requests wait in the admin dashboard, and account names are updated to the names shown below.

`node_modules/` is intentionally not included. `npm install` recreates only the JavaScript server and database packages listed in `package.json`; the project has no React, React DOM, Next.js, Tailwind, or TypeScript dependency. Server and database settings live in `config.js`; no `.env` file is used.

## Account access

After seeding:

| Role | Email | Password |
| --- | --- | --- |
| Dipika Dahal (Administrator) | `admin@sridi.example` | `Admin@123` |
| Ramesh Shrestha (Seller) | `seller@sridi.example` | `Seller@123` |
| Anish Karki (Buyer) | `buyer@sridi.example` | `Buyer@123` |

## Project layout

- `public/index.html` — home page and default website entry point.
- `public/pages/` — the other standalone HTML pages.
- `public/assets/css/` — base, layout, components, page-specific, forms, and responsive styles.
- `public/assets/js/api.js` — browser API and formatting helpers.
- `public/assets/js/app.js` — page rendering and browser interactions.
- `public/assets/images/` — home and property pictures.
- `server/` — JavaScript API routes, controllers, business rules, and socket events.
- `prisma/schema.prisma` — database client generation schema.
- `database.sql` — standalone MySQL database and table creation script.
- `prisma/seed.js` — account and listing setup.
- `uploads/` — listing and profile images.

The public pages are `index.html` plus `pages/properties.html`, `pages/property.html`, `pages/about.html`, `pages/faq.html`, `pages/contact.html`, `pages/terms.html`, `pages/privacy-policy.html`, `pages/login.html`, `pages/register.html`, `pages/forgot-password.html`, `pages/reset-password.html`, `pages/dashboard.html`, and `pages/compare.html`. The `pages/search.html`, `pages/houses.html`, and `pages/lands.html` pages are focused catalogue views.

## Main features

- Public property search, filters, details, and side-by-side comparison.
- Buyer registration, login, saved properties, admin-reviewed contact requests, approved messaging, notifications, and listing reports.
- Seller listing drafts, photo upload/reordering/removal, submission, status changes, inquiries, and account settings.
- Admin dashboard, listing moderation, buyer contact request approval, users, categories, amenities, reports, settings, and audit history.
- Cookie-based sessions, password reset, role checks, validation, and realtime notifications/messages.

Some listings are sample entries. Admin review does not certify property ownership or title.
