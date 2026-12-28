# Marketplace (working name: see `src/config/brand.ts`)

Second-hand occasion wear for Albania. Plan: `docs/PLAN.md`. Undecided or unverified: `docs/OPEN_QUESTIONS.md`.
Work one phase at a time and stop for the founder's review after each.

## Commands
- `pnpm dev`: the one local command. Starts PostgreSQL 17 (`.local/pg`), migrates, runs Next.js on :3000
- `pnpm view`: same local data, production build, fast pages; code changes need a restart
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, then `pnpm test:e2e` (needs the build)
- `pnpm db:generate`: SQL migration from the schema. Commit it; never edit a migration that has shipped
- `pnpm demo`: copies the public pages of the running `pnpm start:test --empty` to `.local/demo-site` for GitHub Pages (`gh-pages` branch). See README
- `pnpm staff <username>`: moderation and operations access for a local account, while `pnpm dev` runs
- `pnpm host`: checks the hosted project in `.env.hosting`; `--apply` creates its tables and photo bucket (docs/HOSTING.md). Only with the founder's yes
- MOCK photo storage is `.local/photos`. `SHOTS=<folder> pnpm test:e2e` saves screenshots
- `pnpm demo:clear`: removes seed people, items and orders from the local database. `pnpm dev` never adds them; only the test site is seeded
- MOCK sign-in stores accounts in the local database. MOCK SMS codes go to `.local/sms.log`, password links to `.local/mail.log`

## Conventions
- `src/modules/<name>/{domain,application,infrastructure,ui}`. Domain is pure; application uses ports. ESLint enforces both
- Requests read and write through `asUser()` (row-level security). `systemDb()` bypasses it: system code only
- Listing status changes only in `catalog/application/manage-listing.ts` and `moderation/application/moderation.ts`; members have no database right to the column
- Every uploaded photo goes through `processPhoto` (re-encoded, metadata gone) and is served by `/api/photos`, which checks who may see it
- Search: `modules/search`. The address bar is the only state (`readSearch` / `toQuery`). Text columns are filled by a trigger; words are folded and cut the same way in `domain/words.ts` and in SQL `search_fold`. IDs come from two owner functions, rows are read under RLS
- Deals: rules in `offers/domain/offer.ts`. Members can only read offers; `offers/application/offers.ts` writes them as system code and checks the person itself. Lock items first (by ID), then the offer
- Orders: rules in `orders/domain/order-machine.ts`, applied only by `applyMove` in `orders/application/move.ts` (locks the order, writes history, items, payment, ledger and notices together). A database trigger refuses any other status change
- Overdue orders move in `runDue`: when a person opens a page that shows them, and through `POST /api/worker` (Bearer `WORKER_SECRET`). The courier is asked before the transaction, never inside it
- Members have no database right to `orders.shipping_address` or `shipments.pickup_address`. Only the buyer sees the delivery address; the seller sees username, city and parcel code
- Ledger: entries come from `ledger/domain/postings.ts` through `post()`, one key per event, never changed afterwards. It records who owes whom, not that we held the money
- Codes by text message: `identity/application/codes.ts` for phones and orders
- Blocks are checked by triggers too (`drizzle/0008_deal_rules.sql`). `are_blocked` answers yes or no and never says who blocked whom
- Every notification is written with `notify()` in the transaction of its event, as a type plus data; the text comes from `messages/*.json`
- Money is integer lek through `@/shared/money`. Parse every input with Zod
- All visible text is in `messages/sq.json` and `en.json`. Albanian first, informal "ti". No brand name in texts
- Colours only through tokens in `globals.css`. New component: add it to `/design` and check 360, 768 and 1440 px
- Next.js 16: middleware is `src/proxy.ts`. Read `node_modules/next/dist/docs` before using an API
- Brand, layout, copy, icons and code are our own. Never copy another marketplace

## Hard rules
- No float money. No order status change outside the state machine. No provider calls outside adapters.
- No real card, personal or production data in development or logs.
- No fake reviews, counters, urgency or testimonials.
- No feature called "done" while mocked: label it `MOCK`.
- No production deployment, paid service or destructive migration without the founder's approval.
- Fix root causes; do not weaken or delete a test to make it pass.
