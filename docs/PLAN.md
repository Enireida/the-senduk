# The Senduk: build plan

Status: **waiting for founder approval.** No application code has been written for this plan.
Checked on 2026-12-27. Facts marked [V] were verified that day in official docs, the npm registry or on this machine. Everything else is a proposal.

## 1. Findings that change the brief

1. **POK does document split payments** [V]. The brief (3.2) says none was found. An order can carry `splitWith` (another POK merchant, or a registered POK user by phone number), and the transfer runs at capture. Limits:
   - the full amount is credited to our merchant account first, then transferred, so it does **not** by itself settle the Law 55/2020 question;
   - a refund does not take back the seller's share; we must recover it, and the refund fails if our balance is too low;
   - a seller who is a POK user must be named when the order is created, and must already have a full POK account;
   - only one recipient per order, which fits our one-seller-per-order rule.

   Plan: keep `ManualBankPayout` as the default, and add `PokSplitPayout` as a second `PayoutProvider` in phase 7 if the lawyer and POK agree.
2. **COD settlement conflicts with the 48 h dispute window.** If the courier pays the seller directly at delivery, there is no money left to refund when a dispute is upheld. The courier must hold the seller's share until the order is COMPLETED, or disputes on COD orders need another source of refunds. This is the most important term in the courier contract.
3. **The state machine has no path from a returned dispute to a refund.** Proposed addition: `RETURNED -> REFUNDED`, allowed only if the buyer had paid. A refused COD parcel ends at RETURNED because no money was taken.
4. **Buyers cannot cancel before confirming.** Proposed addition: `AWAITING_CONFIRMATION | AWAITING_PAYMENT -> CANCELLED`.
5. **TypeScript must be 6.0.x, not latest.** Latest is 7.1.2, but typescript-eslint 8.77 accepts only versions below 6.1 [V]. Revisit when it adds support.
6. **This machine has no Docker** [V]. Supabase's local stack needs a container runtime on Windows [V].
7. **The Git root is the user folder** [V], so commits and CI would cover the whole user folder. Senduk needs its own repository.

## 2. Architecture

A modular monolith in one Next.js app. The worker is the same codebase behind an authenticated endpoint.

```
Browser / PWA ---- Next.js (pages, server actions, webhooks) ---- PostgreSQL
      |                          |                                   |
      |                    module application layer             outbox table
      |                          |                                   |
      +-- signed upload --> Supabase Storage                 worker endpoint
      +-- Realtime (chat)   adapters: payment, courier, SMS, email, payout, invoice
```

- **Dependency direction:** UI -> application -> domain. Infrastructure implements interfaces owned by the application layer. A lint rule blocks imports into another module except through its `index.ts`.
- **Transactions:** a use case changes state, writes its event and its outbox rows in one transaction. Provider calls happen only in the worker or before the transaction, never while rows are locked.
- **Row-level security:** Drizzle normally connects with a role that can bypass RLS, which would make the policies decorative. User requests will therefore run in a transaction that switches to a restricted role and sets the user's claims. Worker and staff code use a separate, named connection. Both paths are tested.
- **Uploads:** the browser shrinks each photo and posts it to our server, which checks the real file type, strips metadata, creates sizes and only then stores it (changed in phase 2; the plan was a signed URL and a worker, see OPEN_QUESTIONS). A listing cannot go live with unprocessed photos.
- **Jobs:** outbox rows are claimed with `FOR UPDATE SKIP LOCKED`, retried with growing delays, then marked dead and shown in admin. Every handler is idempotent.
- **Scheduler:** Vercel Hobby cannot run a schedule every minute [V]. Proposal: `pg_cron` in Supabase calls the worker, so we do not depend on the Vercel plan. To be proven in phase 1.
- **Search:** Postgres with `unaccent`, `pg_trgm` and a synonym table, behind one function, `search()` in `modules/search`. Measured in phase 3 on a laptop: 46,500 items, 16 to 181 ms per search.

### Versions [V]

| Package | Version | Package | Version |
|---|---|---|---|
| next | 16.5.3 | @supabase/supabase-js | 2.121.0 |
| react | 19.3.1 | @supabase/ssr | 0.12.7 |
| typescript | 6.0.3 | supabase (CLI) | 3.8.0 |
| tailwindcss | 4.3.5 | vitest | 5.1.2 |
| drizzle-orm / kit | 0.45.4 / 0.31.11 | @playwright/test | 1.66.1 |
| zod | 4.6.7 | @sentry/nextjs | 11.29.0 |
| next-intl | 4.17.5 | react-aria-components | 1.23.0 |

Node 24 and pnpm 11.3 are installed locally. Exact versions are pinned in the lockfile.

## 3. Folder structure

```
src/
  app/[locale]/(public|account|checkout)/   customer pages
  app/admin/   app/courier/                 staff and courier panels
  app/api/webhooks/   app/api/worker/       machine endpoints
  app/design/                               dev only
  modules/<name>/{domain,application,infrastructure,ui}/index.ts
      identity catalog search offers orders payments ledger shipping
      messaging disputes reviews moderation notifications admin
  shared/{db,money,auth,outbox,config,ui}
  config/brand.ts                           the only place with the brand name
messages/{sq,en}.json
drizzle/                                    committed SQL migrations
tests/{integration,e2e}/                    unit tests sit beside the code
docs/                                       plan, open questions, runbooks, legal drafts
```

## 4. Data model

UUID keys, UTC timestamps, foreign keys everywhere. Main tables from the brief, with the decisions that matter:

| Area | Tables | Key rules |
|---|---|---|
| Identity | users, profiles, addresses, verifications, follows, blocks, consents | unique username and verified phone; phone kept out of `profiles` so it cannot leak with public data |
| Catalogue | categories, category_attributes, brands, sizes, listings, listing_photos, favourites, saved_searches | listing status draft / active / reserved / sold / hidden / removed; price check from settings; defect photo rule enforced on publish |
| Deals | conversations, messages, offers, offer_items, bundles, bundle_items | one conversation per listing and buyer; one open offer per buyer and listing |
| Orders | orders, order_items, order_events | one seller per order; fees and address snapshotted; **partial unique index on `order_items.listing_id` where active** as the last guard against double sale |
| Money | payments, payment_events, ledger_accounts, ledger_transactions, ledger_entries, payouts | unique provider event ID; `UPDATE` and `DELETE` revoked on the ledger; deferred trigger checks each transaction sums to zero |
| Shipping | shipments, shipment_events, courier_settlements, settlement_rows, shipping_zones, shipping_rates | unique settlement file hash; rows matched, mismatched or unknown |
| Trust | disputes, dispute_evidence, reviews, reports, moderation_actions | one review per side per order |
| Platform | notifications, notification_preferences, feature_flags, settings, audit_log, outbox | audit log is append-only |

**Money:** `bigint` amount in the currency's smallest unit used by us, plus a currency code. For ALL that is one whole lek. POK takes main units [V], so its adapter does the conversion.

**Buyer fee:** `50 + 5% of the item total`, rounded half up, once per order. Example: item 2,000 gives a fee of 150. A bundle pays the fixed 50 once.

**Checkout race:** lock listing rows in ID order, check they are active, mark them reserved with an expiry, create the order, commit. The 20-buyer test runs against real Postgres.

## 5. Order state machine

One pure function: `transition(order, event, actor, now) -> { state, effects } | error`. One application service applies it with a row lock and a version check. Direct status updates are blocked by database permissions.

| From | To | Who | Condition | Ledger | Timeout |
|---|---|---|---|---|---|
| DRAFT | AWAITING_CONFIRMATION | buyer | COD allowed, items reserved | none | 30 min |
| DRAFT | AWAITING_PAYMENT | buyer | card flag on, items reserved | none | 30 min |
| AWAITING_CONFIRMATION | CONFIRMED | buyer | valid OTP | none | |
| AWAITING_PAYMENT | CONFIRMED | system | provider says authorised; amount, currency, order match | none; a hold is not income | |
| AWAITING_* | EXPIRED | system | time is up | none; release items | |
| AWAITING_* | CANCELLED **(new)** | buyer | not yet confirmed | none; release items | |
| CONFIRMED | READY_TO_SHIP | seller | label created | none | dispatch deadline |
| CONFIRMED, READY_TO_SHIP | CANCELLED | buyer, seller, agent, system | not picked up; reason recorded | none; void card hold | automatic at deadline |
| READY_TO_SHIP | IN_TRANSIT | courier | pickup scan | none | |
| IN_TRANSIT | DELIVERED | courier | COD: collected amount matches | COD: courier owes seller share, shipping and fee. Card: capture is requested, posted when confirmed | 48 h |
| IN_TRANSIT | REFUSED | courier | reason given | shipping cost to the agreed party | |
| IN_TRANSIT | LOST | courier, agent | proof or time limit | courier compensation claim | |
| REFUSED | RETURNING | courier | return started | none | |
| RETURNING | RETURNED | courier | seller received it | return shipping cost | |
| DELIVERED | COMPLETED | buyer, system | no open dispute | seller share becomes payable | |
| DELIVERED | DISPUTED | buyer | within 48 h | freeze seller share | seller reply window |
| DISPUTED | COMPLETED | agent | seller upheld | release seller share | |
| DISPUTED | REFUNDED | agent, finance approval | no return needed | reverse sale by new entries | |
| DISPUTED | RETURNING | agent | return needed | none | return deadline |
| RETURNED | REFUNDED **(new)** | finance | buyer had paid | reverse sale by new entries | |

Every transition writes `order_events` and queues notifications to the affected side. Payment, shipment and settlement keep their own statuses. For COD, the ledger records what the courier owes to whom; it does not claim Senduk held the money.

### Card holds

Banks usually release a hold after about 7 days [V], while dispatch, delivery and the 48 h window can take longer. Proposed policy, to be tested in phase 7:

- card orders get a shorter dispatch deadline than COD;
- capture at DELIVERED, not at COMPLETED;
- alert at day 5; if the parcel is not delivered by day 6, cancel the hold and ask the buyer to pay again or switch to COD where the courier permits it;
- payout only after COMPLETED. A POK split transfers at capture, so it would pay the seller *before* the dispute window ends. That is a reason not to use it by default.

### POK adapter notes [V]

Signature is HMAC-SHA256 over `timestamp.rawBody`, with a 5 minute tolerance. Answer within 10 seconds. Failed deliveries are retried up to 7 attempts, may repeat and may arrive out of order. Card refunds are possible for 55 days after capture. Order expiry defaults to 24 h, so we set ours to match the reservation.

## 6. Design

The founder replaced the first look on 2026-12-27 with an old market stall: paper ground, framed photos, cardboard price tags, sewn labels, torn receipts and an airmail envelope for the address. The brand name is The Senduk.

- Fonts: Caprasimo for headings, Hanken Grotesk for reading and prices, Mr Dafoe for short script lines.
- Simplified on the founder's request (2026-12-27): white page, plain bold price under the photo. Cardboard, torn paper, hangers, tape measure and the typewriter font are gone; anything above that mentions them no longer applies.
- One light look on purpose. There is no dark version.
- Only our own demo and shop pictures are toned like old film. Members' photos keep their true colours.

Contrast of the base colours against WCAG AA (4.5:1 for text, 3:1 for large text):

| Text | Background | Ratio | AA |
|---|---|---|---|
| ink | paper | 13.72 | pass |
| ink | surface | 16.82 | pass |
| ink | kraft | 8.80 | pass |
| ink | pink | 7.52 | pass |
| ink | cream | 14.61 | pass |
| muted | paper | 7.44 | pass |
| cherry | paper | 6.09 | pass |
| cherry | surface | 7.47 | pass |
| cherry | pink | 3.34 | large text only |
| white | cherry | 7.73 | pass |
| cream | ink | 14.61 | pass |
| pink | ink | 7.52 | pass |
| green | surface | 7.23 | pass |

`/design` shows every component and is reviewed at 360, 768 and 1440 px.

## 7. Phases and exit checks

Each phase ends with lint, types, tests, build, a commit and a report of what works, what is `MOCK` and what is missing.

| Phase | Proof that it is done |
|---|---|
| 1 Foundation | one command starts it locally; CI is green; user A cannot read user B's rows; `/design` reviewed |
| 2 Listings | item listed from a phone-size screen; GPS data gone from the stored photo |
| 3 Discovery | `fustan`, `këmishë` and `kemishe` tests pass; filters survive reload |
| 4 Deals | offer, counter, accept and expire; blocked users cannot write |
| 5 Orders and COD | 20 buyers produce one order; delivered, refused and lost flows balance in the ledger; settlement import flags differences |
| 6 Trust | dispute with return and refund end to end; every staff action is in the audit log |
| 7 Card | POK staging hold, capture, cancel, refund; forged and repeated webhooks rejected; production guard tested |
| 8 Launch | performance targets measured; backup restored for real |
| 9 Growth | after real usage |

The private beta is phases 1 to 6.

## 8. Risks

| # | Risk | Response |
|---|---|---|
| 1 | Courier will not hold COD money for 48 h, or will not pay sellers directly | not settled: phase 5 runs on a `MOCK` courier. The books already separate what the courier owes from what each side is due |
| 2 | Handling seller money needs a licence or a legal opinion | card mode blocked in production until written confirmation is recorded |
| 3 | COD refusals cost shipping both ways | OTP, limits by trust level, reminders, COD block; decide who pays |
| 4 | Card hold expires before delivery | policy in section 5, alerts, tests with a fake clock |
| 5 | Scope is large for one founder; too few listings at launch | one launch category; private beta before phase 7; no phase 9 work early |
| 6 | Personal data leak (addresses, phones, chat) | RLS plus server checks, tested; masked by default |
| 7 | SMS cost and OTP abuse | limits per phone, IP and device; daily spending cap |

## 9. What happens to the first prototype

The small Node and SQLite version in this folder proved the basic flow, but it does not fit this stack. Proposal: keep it untouched as reference, build Senduk in a new repository, and reuse only ideas and Albanian wording that you approve.
