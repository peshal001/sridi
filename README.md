# Sridi Real Estate

Sridi is a real estate listing and management demo for Nepal. The browser interface uses plain HTML, CSS, and JavaScript. A JavaScript Express server provides the API, MySQL access, authentication, uploads, and live message events.

## Run the whole app

Requirements: Node.js 20 or newer and MySQL 8 / MariaDB 10.5 or newer.

1. Start MySQL.
2. Import `database.sql` using phpMyAdmin or the MySQL command line. It creates `sridi_real_estate` and all tables.
3. Copy `.env.example` to `.env`. Set `DATABASE_URL` for your MySQL user and set long random JWT secrets.
4. From this project folder, run:

   ```powershell
   npm install
   npm run db:generate
   npm run db:seed
   npm start
   ```

5. Open `http://localhost:8000`.

The site, API, uploaded photos, and realtime socket all use the same server and port. Use `npm run dev` as the same local start command.

## Demo accounts

After seeding:

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@sridi.example` | `Admin@123` |
| Seller | `seller@sridi.example` | `Seller@123` |
| Buyer | `buyer@sridi.example` | `Buyer@123` |

## Project layout

- `public/` — separate HTML pages, shared JavaScript, CSS files, and images.
- `public/css/` — base, layout, components, forms, and responsive styles.
- `public/js/api.js` — browser API and formatting helpers.
- `public/js/app.js` — page rendering and browser interactions.
- `server/` — JavaScript API routes, controllers, business rules, and socket events.
- `prisma/schema.prisma` — database client generation schema.
- `database.sql` — standalone MySQL database and table creation script.
- `prisma/seed.js` — demo account and listing seed.
- `uploads/` — listing and profile images.

The public HTML pages are `index.html`, `properties.html`, `property.html`, `about.html`, `faq.html`, `contact.html`, `terms.html`, `privacy-policy.html`, `login.html`, `register.html`, `forgot-password.html`, `reset-password.html`, `dashboard.html`, and `compare.html`. The `search.html`, `houses.html`, and `lands.html` pages are focused catalogue views.

## Main features

- Public property search, filters, details, and side-by-side comparison.
- Buyer registration, login, saved properties, inquiries, messaging, notifications, and listing reports.
- Seller listing drafts, photo upload/reordering/removal, submission, status changes, inquiries, and account settings.
- Admin dashboard, approvals, listing moderation, users, categories, amenities, reports, inquiries, settings, and audit history.
- Cookie-based sessions, password reset, role checks, validation, and realtime notifications/messages.

All listings and users are demonstration data. Admin review does not certify property ownership or title.
