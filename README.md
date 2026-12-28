# DriveNow – Web-Based Car Rental System

Software Engineering term project (Sivas Bilim ve Teknoloji Üniversitesi), individual project by Burak Yalıtuna (230201072).

DriveNow lets customers search for available rental cars, book and pay online (simulated payment), cancel and review their rentals. Administrators manage the fleet, branches, categories, check-out / check-in, maintenance and see a dashboard.

**Stack:** React 18 (Vite, React Router 7) · Node.js + Express 5 · PostgreSQL · JWT + bcrypt · Zod 4

---

## 1. Requirements

- Node.js 20 or newer
- PostgreSQL 14 or newer, running locally (the `postgres` superuser password is needed once for setup)

## 2. Setup (first time)

```bash
# 1) Backend
cd server
npm install
copy .env.example .env        # Windows   (macOS/Linux: cp .env.example .env)
# open .env and set YOUR_POSTGRES_PASSWORD and a long random JWT_SECRET
npm run db:setup              # creates database "drivenow", 8 tables and demo data
npm run dev                   # API on http://localhost:4000

# 2) Frontend (second terminal)
cd client
npm install
npm run dev                   # app on http://localhost:5173
```

> If your PostgreSQL password contains special characters (`@ : / #`), URL-encode them in `DATABASE_URL` (e.g. `@` → `%40`).

`npm run db:setup` can be run again at any time to reset the demo data.

## 3. Demo accounts

| Role | E-mail | Password |
|---|---|---|
| Administrator | admin@drivenow.com | Admin1234 |
| Customer | ahmet@example.com | Demo1234 |
| Customer | elif@example.com | Demo1234 |
| Customer | mehmet@example.com | Demo1234 |

Test cards (no real payment): `4242 4242 4242 4242` → approved, `4000 0000 0000 0002` → declined. Any future expiry (e.g. 12/29) and any 3-digit CVC.

The seed data is relative to today, so there is always one rental to **check out today** (Elif, Peugeot 3008), one **overdue rental to check in** (Mehmet, Renault Clio → late fee), completed rentals to review and an upcoming booking to cancel.

## 4. Project structure

```
server/
  db/schema.sql          8 tables, constraints, exclusion constraint against double booking
  db/setup.js            creates DB + tables + demo data
  src/app.js             middleware chain: helmet → cors → json → sanitize → routes → errorHandler
  src/config/            env.js (reads .env), db.js (pool + withTransaction)
  src/middleware/        auth (JWT + roles), validate (Zod), sanitize (strip HTML), errorHandler
  src/routes/            URL → controller
  src/controllers/       read request, send response
  src/services/          business rules + SQL (parameterized)
  src/validators/        Zod schemas for every input
  src/utils/             logger (PII masking), AppError, dates
  tests/                 unit tests for price rules (npm test)
client/
  src/pages/             Home, VehicleDetail, Checkout, MyReservations, Account, Login, Register
  src/pages/admin/       Dashboard, Reservations, Fleet, Settings
  src/components/        Navbar, VehicleCard, CarIcon, Alert, ...
```

## 5. Requirement coverage

| Req. | Where |
|---|---|
| FR-01/02/03 register, unique e-mail, login | `authService.js`, `Register.jsx`, `Login.jsx` |
| FR-04 roles | `middleware/auth.js` (`authorize('admin')`), `ProtectedRoute.jsx` |
| FR-05/06 search, filters, availability | `vehicleService.search`, `Home.jsx` |
| FR-07 vehicle details + reviews | `vehicleService.getById`, `VehicleDetail.jsx` |
| FR-08..12 booking, price, date rules, no double booking, payment | `reservationService.create`, `schema.sql` (`no_double_booking`) |
| FR-13/14/15 cancel, history, review | `reservationService`, `MyReservations.jsx` |
| FR-16/17 vehicles, branches, categories | `adminService`, `Fleet.jsx`, `Settings.jsx` |
| FR-18/19 check-out / check-in with late fee | `adminService.checkOut/checkIn`, `admin/Reservations.jsx` |
| FR-20 maintenance | `adminService.addMaintenance/finishMaintenance` |
| FR-21 dashboard | `adminService.dashboard`, `Dashboard.jsx` |
| FR-22 reservation search | `adminService.searchReservations` |

## 6. Tests and CI

```bash
cd server
npm test                      # unit tests (pricing rules)
# integration tests: use a SEPARATE test database, it is wiped first
TEST_DATABASE_URL=postgresql://postgres:PASSWORD@127.0.0.1:5432/drivenow_test npm run test:integration
```

GitHub Actions (`.github/workflows/ci.yml`) runs on every push to `main`: `npm audit`, unit tests, 14 integration tests against a PostgreSQL service container (SQL injection, XSS, RBAC, double booking, rate limiting, account deletion …) and the production build of the client.

## 7. Deployment

One Render web service serves both the API and the built React app; the database is Render PostgreSQL. Live: https://drivenow-ydm8.onrender.com

## 8. Security, safety and privacy

- **Input validation:** Zod schema on every endpoint (types, lengths, formats) → `400 Bad Request`.
- **XSS:** all incoming strings are stripped of HTML (`sanitize-html`); React escapes output.
- **SQL injection:** only parameterized queries (`$1, $2 …`) via `pg`.
- **Secrets:** `DATABASE_URL`, `JWT_SECRET` only in `.env` (git-ignored); `.env.example` is committed.
- **Brute force:** `express-rate-limit` on login/register → `429 Too Many Requests`.
- **Transactions:** multi-step writes use `withTransaction` (BEGIN / COMMIT / ROLLBACK).
- **Graceful degradation:** if PostgreSQL goes down, the API answers `503` with a friendly message, logs the error to `logs/error.log` and keeps running. Set `DEMO_TX_DELAY_MS=8000` in `.env` to have time to stop the database during a booking.
- **Privacy:** bcrypt (cost 12) password hashes, e-mails/phones masked in logs, phone/license only visible to admins, marketing consent unchecked by default, "Download my data" and one-step "Delete my account & data".
