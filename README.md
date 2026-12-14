# BusGo

A full-stack bus ticket booking platform with real-time seat selection, Razorpay payments, and PDF e-tickets delivered by email.

## Tech Stack

**Client:** React 19, TypeScript, Vite, Tailwind CSS v4, Zustand (client state), TanStack Query (server state), React Router, React Hook Form + Zod, Axios
**Server:** Node.js, Express, TypeScript, Prisma ORM
**Database:** PostgreSQL (Neon, serverless)
**Cache / Seat Locks:** Redis (Upstash, via ioredis)
**Payments:** Razorpay (test mode)
**Background jobs:** pg-boss (job queue on PostgreSQL)
**Tickets:** PDFKit + qrcode (PDF with QR), Nodemailer (Gmail SMTP)
**Infra (planned):** Vercel (client), Render (server)

## Project Structure
busgo/
├── client/       React + Vite + Tailwind frontend
├── server/       Express + TypeScript + Prisma backend
├── screenshots/  Proof-of-work screenshots
└── README.md

```

## Frontend

### Routes

| Path | Page | Notes |
|---|---|---|
| `/` | Home | Hero with the search form |
| `/login` | Login | Form validation, redirects back to the page the user wanted |
| `/register` | Register | Logs the user in straight after sign-up |
| `/search?from=&to=&date=&passengers=&time=` | Search results | Bus cards with time-of-day filters |
| `/schedules/:scheduleId/seats` | Seat map | Placeholder until Day 8 |

### State management

State is split by what it is, and each kind has its own tool:

| What | Tool | Why |
|---|---|---|
| Who is logged in (`user`, `token`) | Zustand `authStore`, persisted to `localStorage` | Survives a page refresh |
| Search form (`from`, `to`, `date`, `passengers`) | Zustand `searchStore`, persisted | The form remembers your last search |
| Selected seats and passenger names | Zustand `seatStore`, **not** persisted | Seat locks expire after 10 minutes, so a saved selection would go stale |
| Bus search results | TanStack Query | Loading, error and cache handling for data that lives on the server |

The search results page keeps its search in the **URL**, so results can be refreshed, bookmarked and shared. The store only remembers the form for next time.

### API client

`lib/api.ts` is one Axios instance with two interceptors:
- **Request:** attaches `Authorization: Bearer <token>` to every request when the user is logged in.
- **Response:** if a request with a token gets a `401` (an expired 7-day token), the user is logged out automatically. Login and register calls are excluded, because a wrong password is also a `401`.

`getErrorMessage()` turns the server's two error shapes (`{ error }` and `{ error: "Validation failed", details }`) into one readable message.

### Forms

Login, register and search use React Hook Form with Zod schemas that mirror the server's rules, so users see errors instantly and the server still validates every request. Register has an extra "confirm password" field that is never sent to the server.

### Design tokens

Colors and the Inter font are defined once in `index.css` using Tailwind v4's `@theme` block, which creates classes like `bg-brand`, `bg-cta` and `text-cta-text`. Tailwind v4 does not read `tailwind.config.js` by default.


## API Endpoints

| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Create a new user account, returns JWT |
| POST | `/api/auth/login` | Public | Authenticate existing user, returns JWT |
| GET | `/api/routes/search` | Public | Search schedules by route and date, with optional time-of-day filter |
| GET | `/api/schedules/:id/seats` | Optional | Live seat map for a schedule (available / booked / locked) |
| POST | `/api/seats/lock` | Required | Temporarily hold seats for 10 minutes |
| POST | `/api/seats/unlock` | Required | Release seats you are holding |
| POST | `/api/payments/create-order` | Required | Verify seat locks, price the booking, create a Razorpay order |
| POST | `/api/payments/verify` | Required | Verify the payment signature, write the booking atomically, queue the ticket |
| GET | `/api/bookings/:id/ticket` | Required | Ticket status; returns a `downloadUrl` when the PDF is ready |
| GET | `/api/bookings/:id/ticket/file` | Required | Download the ticket PDF (owner or admin only) |

### Search

`GET /api/routes/search?from=Chennai&to=Bangalore&date=2026-11-23`

| Param | Required | Description |
|---|---|---|
| `from` | Yes | Origin city (case-insensitive) |
| `to` | Yes | Destination city (case-insensitive) |
| `date` | Yes | Travel date in `YYYY-MM-DD` format |
| `time` | No | `morning` (5–11), `afternoon` (12–17), or `night` (18–23) |

The response is `{ "results": [...], "count": n }`.

### Seat status

`GET /api/schedules/:id/seats` returns every seat on the bus with a status of `available`, `booked`, or `locked`.

- **booked** — an active (non-cancelled) booking exists for that seat on that schedule, read from PostgreSQL
- **locked** — a temporary hold exists in Redis (`seat:{scheduleId}:{seatId}`), set to expire automatically
- **lockedByYou** — included on locked seats; `true` only when a valid JWT is sent and it belongs to the user holding the lock

The route is public, but sending a token lets the response tell you which locks are yours.

### Seat locking

`POST /api/seats/lock` and `POST /api/seats/unlock` both take the same body and require a Bearer token:

```json
{
  "scheduleId": "uuid-of-the-schedule",
  "seatIds": ["uuid-of-seat-1", "uuid-of-seat-2"]
}
```

**Lock responses**

| Status | Meaning |
|---|---|
| `200` | All seats locked; returns `lockedSeatIds` and `expiresInSeconds: 600` |
| `400` | Invalid IDs, more than 6 seats, seats from a different bus, or the bus has already departed |
| `404` | Schedule not found |
| `409` | A seat is already booked, or currently held by another user |

**How it works**

- Each lock is a single atomic Redis command: `SET seat:{scheduleId}:{seatId} {userId} EX 600 NX`. `NX` means "only if the key doesn't exist", so when two users race for the same seat, exactly one succeeds and the other gets a 409.
- The 10-minute expiry is part of the same command, so abandoned locks clear themselves with no cleanup job.
- Locking several seats is all-or-nothing. If any seat is taken, the seats already grabbed in that request are released.
- Locking a seat you already hold refreshes its 10-minute timer instead of failing.
- Unlock releases only seats held by the caller, using a Lua script so the ownership check and delete happen atomically. Seats held by someone else are returned in `skippedSeatIds` and left untouched.

**Why Redis TTL instead of a `locked_at` column in Postgres:** the lock is checked, written and timed in one atomic step, so there is no read-then-write race, and Redis expires stale locks itself instead of needing a cron job to sweep them.

### Payments

Booking is a two-step flow. Both endpoints require a Bearer token, and both must be called by the same user who locked the seats.

```
Lock seats → POST /payments/create-order → Razorpay checkout → POST /payments/verify → booking saved → ticket queued
```

**`POST /api/payments/create-order`**

```json
{
  "scheduleId": "uuid-of-the-schedule",
  "passengers": [
    { "seatId": "uuid-of-seat-1", "passengerName": "Viswa" }
  ]
}
```

| Status | Meaning |
|---|---|
| `201` | Order created; returns `orderId`, `amount` (in paise), `currency`, `keyId` |
| `400` | Duplicate seats, or seats that don't belong to this schedule's bus |
| `404` | Schedule not found |
| `409` | A seat is already booked, or the user's seat lock has expired |

- The price is calculated on the server from the schedule's fare. The client never sends an amount.
- The user's Redis locks are checked and extended to 15 minutes, so the lock can't expire while the user is paying.
- Passenger and seat details are stored server-side in Redis (`order:{orderId}`, 30 min TTL), so `verify` doesn't trust the client for them.

**`POST /api/payments/verify`**

```json
{
  "razorpay_order_id": "order_xxxxxxxxxxxxxx",
  "razorpay_payment_id": "pay_xxxxxxxxxxxxxx",
  "razorpay_signature": "hex-hmac-from-razorpay"
}
```

| Status | Meaning |
|---|---|
| `201` | Booking created; returns `bookingId` and `pnr` |
| `200` | Order was already verified; returns the same `bookingId` and `pnr` (idempotent) |
| `400` | Invalid payment signature |
| `403` | The order belongs to a different user |
| `409` | The seat was taken by someone else; payment is refunded |
| `410` | Order context expired |

**How it works**

- **Signature check:** Razorpay signs `orderId|paymentId` with HMAC-SHA256 using the account's secret. The server recomputes it and compares with `crypto.timingSafeEqual`, so a forged "payment succeeded" request is rejected.
- **Atomic write:** the Booking row and all its BookingItem rows are written inside one `prisma.$transaction()`. If any seat insert fails, Postgres rolls back everything, so there's never a booking with only some of its seats.
- **Double-booking guard:** `BookingItem` has `@@unique([scheduleId, seatId])`. Even if a Redis lock expired at the wrong moment, the database rejects the second booking, and the user is refunded.
- **Idempotent:** retrying `verify` for an order that's already booked returns the same PNR instead of creating a duplicate.
- **Cleanup order:** Redis locks are released only after the database commit succeeds, so a failed write leaves the user's lock intact for a retry.
- **Ticket job:** after the commit, a ticket job is queued without waiting for it, so `verify` responds immediately.

**Why `scheduleId` is also stored on `BookingItem`:** a unique constraint can only use columns of its own table. Copying `scheduleId` onto `BookingItem` lets Postgres enforce "one seat, once per schedule" directly.

### E-tickets and background jobs

Generating a PDF and sending an email take seconds, so they don't run inside the payment request. They run as a background job.

```
/verify commits the booking → job { bookingId } added to the queue → /verify responds
                                    ↓ (background worker, same server process)
      load booking → build PDF with QR → save file → set ticketUrl → email the PDF
```

**`GET /api/bookings/:id/ticket`**

| Status | Meaning |
|---|---|
| `200` | `{ "status": "ready", "downloadUrl": "/api/bookings/:id/ticket/file" }` |
| `202` | `{ "status": "processing" }`; the ticket is still being generated, try again shortly |
| `403` | The booking belongs to another user (admins can access any booking) |
| `404` | Booking not found |

`GET /api/bookings/:id/ticket/file` streams the PDF. It goes through an ownership check, so tickets are never served from a public folder.

**The ticket PDF** has the BusGo header, PNR, passenger names and seat numbers, route, departure and arrival times (in IST), the fare, and a QR code that encodes the `bookingId` so the boarding scanner (Day 12) can look the booking up.

**Why pg-boss (jobs in PostgreSQL) instead of a Redis queue:**
- Jobs live in the Neon database that is already part of the stack, so there's no extra service to run, and the queue doesn't use up the free Upstash command quota.
- Failed jobs retry automatically (3 retries, 10 seconds apart). The worker is idempotent, so a retry safely overwrites the same PDF.
- Each job uses the `bookingId` as its job id, so a retried `verify` can never queue two tickets for one booking.

**Built for Neon's free tier:** pg-boss normally polls the database every 2 seconds, which would keep a serverless database awake permanently. Here its background maintenance and scheduler loops are turned off, and the worker only polls every 10 minutes as a safety net. New jobs don't wait for that, because the API wakes the worker in-process the moment a job is queued. In a local test the idle polling went from about 120 transactions a minute with default settings to none.

**Storage:** PDFs are saved to `server/uploads/` for development. For production this is one function to swap for object storage such as Cloudflare R2, because Render's free disk is wiped on redeploy.

## Setup

1. Clone the repo
2. `cd server && npm install`
3. `cd client && npm install`
4. Copy `server/.env.example` to `server/.env` and fill in:
   - `DATABASE_URL` — your Neon Postgres connection string
   - `JWT_SECRET` — any long random string (generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
   - `REDIS_URL` — your Upstash Redis TLS connection string (starts with `rediss://`)
   - `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` — test-mode keys from the Razorpay dashboard (Test mode → Account & Settings → API Keys → Generate Key). Never commit real keys.
    - `SMTP_USER` and `SMTP_PASS` — a Gmail address and a Gmail **app password** (Google Account → Security → 2-Step Verification → App passwords). Optional: if they're empty, tickets are still generated but not emailed.
    - `PORT` — defaults to 5000
5. Copy `client/.env.example` to `client/.env`. It has one value, `VITE_API_URL=http://localhost:5000/api`, which is where the client finds the API.
6. `cd server && npx prisma migrate dev` — creates all 7 tables on Neon
7. `npx prisma db seed` — populates 3 routes, 6 buses, 240 seats, 42 schedules
8. Run both dev servers separately: `npm run dev` in `client/` (http://localhost:5173) and `npm run dev` in `server/`

Requires **Node 22.12 or newer** (pg-boss). The first server start also creates a `pgboss` schema in the database for the job queue; Prisma only manages the `public` schema.

## Demo Data

Running the seed script creates realistic sample data:
- **3 routes** — Chennai↔Bangalore, Bangalore↔Hyderabad, Hyderabad↔Chennai
- **6 buses** — one SLEEPER and one AC_SLEEPER per route
- **240 seats** — 40 per bus (A1–H5 grid, split across lower/upper deck)
- **42 schedules** — 7 days of departures per bus, with distance-based fares

Schedules cover 7 days from the day the seed was run. If searches return nothing, or a bus says it has already departed, run `npx prisma db seed` again. The seed clears routes, buses, seats, schedules **and bookings** first, so re-seeding deletes any test bookings. Users are kept.

## Progress

- [x] **Day 1** — Monorepo scaffold, Tailwind client, Express + tsx server, Prisma schema (7 models), Neon DB connected and migrated
- [x] **Day 2** — Auth API (register/login) with bcrypt + JWT, auth middleware, centralized error handling (Zod + Prisma errors), Prisma seed script with realistic demo data, tested end-to-end in Postman
- [x] **Day 3** — Search API with date and time-of-day filters, seat status API merging PostgreSQL bookings with Redis locks, optional-auth middleware, Upstash Redis connected
- [x] **Day 4** — Redis seat locking with atomic `SET NX EX`, lock/unlock APIs with ownership checks (Lua compare-and-delete), all-or-nothing multi-seat locking, concurrency verified with two simultaneous requests (one `200`, one `409`)
- [x] **Day 5** — Razorpay test-mode integration: server-priced orders, HMAC-SHA256 signature verification, atomic booking write with `prisma.$transaction()`, idempotent verify, `(scheduleId, seatId)` unique constraint as a database-level double-booking guard
- [x] **Day 6** — Async e-tickets: pg-boss job queue on PostgreSQL (retries, per-booking dedupe, tuned to let a serverless database sleep), PDFKit ticket with QR code, Nodemailer email with the PDF attached, authenticated ticket download endpoints; `/verify` no longer waits for PDF or email work
- [x] **Day 7** — React frontend foundation: three Zustand stores (auth and search persisted), Axios client with token and expiry interceptors, validated login and register forms (React Hook Form + Zod), search form and results page powered by TanStack Query with time-of-day filters, brand design tokens in Tailwind v4


 ## Screenshots

### Database (Prisma Studio)

![Routes table in Prisma Studio](screenshots/prisma-studio-routes.png)

![Buses table in Prisma Studio](screenshots/prisma-studio-buses.png)

![Schedules table in Prisma Studio](screenshots/prisma-studio-schedules.png)

### Auth API (Postman)

![Successful register response in Postman](screenshots/register-success.png)

![Successful login response in Postman](screenshots/login-success.png)

![Successful search buses response in Postman](screenshots/search-buses.png)

![Successful seat status response in Postman](screenshots/seat-status.png)

### Seat Locking

**Concurrent lock test — one 200, one 409**
![Race test result](screenshots/race-test-result.png)

**Conflict response — 409**
![Lock conflict](screenshots/lock-conflict-409.png)

### Payments (Razorpay test mode)

**Create order — 201**
![Create order](screenshots/day5-create-order.png)

**Verify payment — booking created with PNR**
![Verify success](screenshots/day5-verify-success.png)

**Booking and BookingItem rows in Prisma Studio**
![Booking rows](screenshots/day5-prisma-studio-booking.png)
![Bookingitem rows](screenshots/day5-prisma-studio-bookingitem.png)

**Order in the Razorpay test dashboard**
![Razorpay dashboard](screenshots/day5-razorpay-dashboard.png)

### E-tickets

**Generated ticket PDF**
![Ticket PDF](screenshots/day6-ticket-pdf.png)

**Ticket delivered by email**
![Ticket email](screenshots/day6-ticket-email.png)

**Background worker log**
![Worker log](screenshots/day6-worker-log.png)

**Job queue table (pgboss.job)**
![pg-boss job table](screenshots/day6-pgboss-job-table.png)

### Frontend

**Home page with the search form**
![Home search](screenshots/day7-home-search.png)

**Register form validation**
![Register validation](screenshots/day7-register-validation.png)

**Search results (mobile)**
![Search mobile](screenshots/day7-search-mobile.png)

**Login persisted in the browser**
![Auth persistence](screenshots/day7-auth-persist.png)



