# ParaKhata — Smart Digital Ledger for Local Retailers (Studio1 Buildathon PS-02)

ParaKhata transforms traditional paper-based *khata* bookkeeping for neighbourhood retail stores into an intelligent digital retail management platform. Built with Next.js App Router, TypeScript, Tailwind CSS, Recharts, SQLite (`node:sqlite`), and Geniffy long-term customer memory.

All seeded identities, phone numbers (`TEST-...`), addresses, and transactions are fictional test data.

---

## Core Flow: SAVE → RETURN → RETRIEVE → CONTINUE

1. **SAVE:** A customer places an order and records a full or partial payment. Confirmed orders and payments are stored in SQLite and persisted as customer-isolated memories in Geniffy.
2. **RETURN:** Days later, in a fresh session, the customer sends a natural message in English, Bengali (`বাংলা`), or Hindi (`हिन्दी`), e.g. *"Same as last week, plus 2 kg atta."* or *"গত সপ্তাহের মতোই ২ কেজি আটা দাও।"*.
3. **RETRIEVE:** Before drafting, the server calls Geniffy `briefing()` and `contextFull()` scoped strictly to that customer's labels within the shop space.
4. **CONTINUE:** ParaKhata builds an editable order draft, calculates line totals and projected balance, preserves the original message, and asks the shopkeeper to **Confirm & Save** before recording it to the ledger or Geniffy.

---

## Architecture & Tech Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, `lucide-react`, `recharts`
- **Backend:** Next.js API Routes (`/api/dashboard`, `/api/customers`, `/api/orders/*`, `/api/payments`, `/api/promises`, `/api/briefing`, `/api/memory`, `/api/settings`, `/api/khata`)
- **Database (`lib/db/`):** SQLite via Node.js built-in `node:sqlite` (`DatabaseSync`) wrapped behind a `KhataRepository` interface (`lib/db/types.ts`) so PostgreSQL can be swapped in without changing API handlers or UI components.
- **Long-Term Memory (`lib/memory.ts`):** Server-only Geniffy SDK (`geniffy`) using **one Geniffy space per shop** (`PARAKHATA_SHOP_ID`, default `shop_para_demo`) with strict customer-level label/project isolation (`customer`, `project`, `category`), `GeniffyError.requestId` logging, and graceful fallback when `GENIFFY_API_KEY` is unset or unreachable.
- **Multilingual Order Parser (`lib/orders/parser.ts`):** Deterministic English, Bengali (`০-৯`), and Hindi (`०-९`) parser supporting repeat-order phrases, item additions, item removals, and catalog pricing.

### Implemented Modules
- **Dashboard (`/`)**: 6 KPIs (Total Sales, Total Outstanding Credit, Today's Orders, Pending Deliveries, Payments Collected, Pending Collections), 7-day Sales vs. Collections Recharts bar chart, Today's Delivery & Collection schedules, Recent Transactions, Customer Activity, and Quick Actions.
- **Customers (`/customers`, `/customers/[id]`)**: Full CRUD with unique IDs, search/filter, and dedicated customer profile showing orders, payment history, outstanding balance, payment promises, and frequently ordered items.
- **Smart Orders (`/orders`)**: Multilingual message composer, Geniffy recall preview, editable order draft before confirmation, and status pipeline (`pending`, `confirmed`, `completed`, `cancelled`).
- **Digital Khata (`/khata`)**: Customer credit ledger (`Outstanding = Confirmed Purchases - Recorded Payments`), full/partial/multiple/correction payments, and idempotency-key duplicate payment prevention.
- **Collections (`/collections`)**: Payment promise tracker (`Due Today`, `Overdue`, `Upcoming`, `Collected`) with copyable reminder drafts (manual send only).
- **Daily Briefing (`/deliveries`)**: Dedicated daily deliveries & collections briefing with delivery dispatch/completion actions.
- **Customer Memory (`/memory`)**: `"WHAT DOES PARAKHATA REMEMBER?"` panel showing categorized memories, memory IDs, **Refresh Memory**, **Correct Memory**, and **Forget Customer Memory**.
- **Settings (`/settings`)**: Shop profile, default interface language (`en`/`bn`/`hi`), Geniffy status (never exposing secrets), multilingual product catalog, and demo reset.

---

## Installation & Local Setup

1. **Prerequisites:** Node.js `22.5+` (verified with `v26.13.0` for built-in `node:sqlite`).
2. **Navigate to the app directory and install dependencies:**
   ```bash
   cd digital-khata
   npm install
   ```
   *(On Windows PowerShell if `npm.ps1` is blocked by execution policy, use `npm.cmd` instead of `npm`.)*

3. **Configure environment variables:**
   ```bash
   cp .env.example .env.local
   ```
   Edit `.env.local`:
   ```env
   GENIFFY_API_KEY=your_geniffy_api_key_here
   PARAKHATA_SHOP_ID=shop_para_demo
   ```
   - Leave `GENIFFY_API_KEY=` blank to run the SQLite khata UI with graceful memory fallback.
   - Never commit `.env.local` (already listed in `.gitignore`). `GENIFFY_API_KEY` is read strictly on the server in `lib/memory.ts`.

4. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

---

## Verification & Testing

- **TypeScript check:**
  ```bash
  npm run lint
  ```
- **Production build:**
  ```bash
  npm run build
  ```
- **End-to-end test suite (Tests 1–5):**
  Run after `npm run build` (uses an isolated temporary SQLite database and temporary Geniffy test space):
  ```bash
  npm test
  ```
  Covers:
  - **TEST 1:** Rina's ₹700 order + ₹250 partial payment = ₹450 outstanding + duplicate payment guard.
  - **TEST 2:** Fresh server restart + `"Same as last week, plus 2 kg atta."` + Bengali `"গত সপ্তাহের মতোই ২ কেজি আটা দাও।"` + item removal, preserving prior ₹450 due until confirmed.
  - **TEST 3:** Remaining ₹450 payment settles outstanding balance to ₹0.
  - **TEST 4:** Cross-customer isolation (`c-suman` sees zero data from `c-rina`).
  - **TEST 5:** Live Geniffy shop-space isolation and `correct()` retrieval (runs automatically when `GENIFFY_API_KEY` is configured).
- **Geniffy SDK smoke test:**
  ```bash
  npm run test:memory
  ```

---

## Production Deployment Notes

1. Set `GENIFFY_API_KEY` and `PARAKHATA_SHOP_ID` as server-side environment variables in your hosting platform (never `NEXT_PUBLIC_*`).
2. Swap `SqliteKhataRepository` in `lib/db/index.ts` for a PostgreSQL implementation of `KhataRepository` (`lib/db/types.ts`) for multi-instance concurrent production workloads.
3. Add shopkeeper authentication, session-derived `shopId`, CSRF protection, and rate limiting on `/api/*` before serving real customer records.
4. Build and start:
   ```bash
   npm run build
   npm start
   ```
