# Open questions

Nothing here may be guessed in code. Until answered, the default applies behind a setting or a mock.

## Blocks phase 1

| # | Question | Default if you agree |
|---|---|---|
| 1 | Where does the repository live? | own repository, outside OneDrive |
| 2 | Install Docker Desktop for the local database? | yes; the alternative is a Supabase cloud development project |
| 3 | Launch category? | occasion and wedding wear |

## Blocks phase 5 (COD)

| # | Question | Who |
|---|---|---|
| 4 | Which courier, and will it hold the seller's share until 48 h after delivery? | founder, courier |
| 5 | Can it pay sellers directly, how often, and in what file format? | courier |
| 6 | Who pays shipping for a refused or lost parcel? | founder, courier |
| 7 | Is opening before paying allowed? | courier |
| 8 | Which SMS provider delivers reliably to Albanian numbers, and at what price? | to research |

## Blocks card payments or public launch

| # | Question | Who |
|---|---|---|
| 9 | Does receiving or splitting seller money fall under Law 55/2020? | lawyer |
| 10 | Is NIPT registration complete? | founder |
| 11 | Does POK enable split payments for our account, and can sellers be POK users? What are the fees? | POK |
| 12 | Fiscalisation rules for the buyer fee and for shipping? | accountant |
| 13 | Retention periods and duties under Law 124/2024? | lawyer |
| 14 | Is the name free as a trademark and domain? | founder |

## Small defaults, change any time

Reservation 30 minutes; dispatch deadline 3 days for COD and 2 for card; fee rounded half up; fixed 50 ALL charged once per bundle.

## Left open by phase 1

- **Supabase was never contacted.** The auth adapter is written and type-checked only. It needs a project (EU) or Docker with the Supabase CLI. Until then sign-in is `MOCK`. Everything for the first real host is in `docs/HOSTING.md`.
- **Host:** Netlify is prepared because the founder asked about it. Which plan, and is a slow free trial acceptable?
- **SMS provider** is not chosen. `MOCK` locally; phone verification is unavailable elsewhere.
- **Password reset** works with the `MOCK` sign-in. With Supabase it is written, never run; the email template and the redirect address need setting there.
- **Not built yet:** staff MFA, account export and deletion.
- **CSP** still allows inline scripts, because Next.js needs nonces for a strict policy. Phase 8.
- **Sentry** is not installed: it needs an account.
- **Background jobs:** the outbox table exists, the worker does not. Scheduler choice (pg_cron or Vercel Cron) is untested.
- **Terms and privacy pages** are a `DRAFT` (`src/content/info.ts`). They describe what the site does; business name, contact, minimum age, returns, retention and liability stand in [brackets]. A lawyer must review them before any real user.
- **Contact address:** none yet. Set `email` in `src/config/brand.ts` and the footer shows it.
- **Children's clothes:** items are for women, men or both. Children need their own sizes first: does the founder want them?
- **Albanian text** needs the founder's review.
- **Windows with Avast and McAfee:** several bundled Chromium shells at once froze loopback traffic, so local browser tests use Edge.

## Left open by phase 2

- **Photo storage is `MOCK`** (files on disk). The Supabase Storage adapter is written and tested against a stand-in only; `pnpm host` tries it on the real project.
- **Changed from the plan:** photos are processed during the upload request, not by a worker after a signed upload. The browser shrinks them first, so they stay under the host's body limit. Simpler, and no photo is ever stored unprocessed. Revisit if uploads get slow.
- **HEIC:** iPhone photos opened in a browser that cannot decode HEIC are refused with a message. Safari can decode them. Not tested on a real iPhone.
- **Moderation is closed outside local and test** until staff have MFA. A second person's review, appeals and suspending members are phase 6.
- **Contact details** (phone, email, link) in a listing block publishing. This is our own rule: does the founder want it?
- **Prohibited items:** the list needs the founder and a lawyer. Nothing checks photos automatically.
- **Profile picture** is not built. Reviews on the profile come with phase 6.
- **Old removed or hidden items** keep their photos in storage. A retention period is needed (Law 124/2024).

## Left open by phase 3

- **Synonyms and word endings** were written by us (`drizzle/0006_search_rules.sql`, `modules/search/domain/words.ts`). A native reader should add regional words.
- **Only available items** appear in search. Reserved and sold ones do not. Our choice: does the founder agree?
- **Favourites and saved searches** have tables but no screens yet. They were not part of the phase as asked. Saved search alerts need the notifications of phase 4.
- **Brand** is found by typing it, there is no brand filter: brand names are free text until someone approves a list.
- **Measurements** (bust, waist, length) are not a filter yet. For occasion wear this may matter more than the label size.
- **Search limit:** 240 pages a minute for one IP address. Mobile networks share addresses, so watch this after launch.

## Left open by phase 4

- **Our own values, to confirm:** an offer lasts 48 hours, cannot be under 50% of the price, and a bundle holds 10 items (`modules/offers/domain/offer.ts`).
- **An accepted offer reserves nothing.** The item stays on sale at its public price until phase 5 connects it to an order, and the page says so. Phase 5 must decide how long the agreed price holds and what happens to other offers.
- **No email, SMS or push.** Notifications exist only on the site. Email needs a provider, a sending domain and a choice per person (`notification_preferences` exists, no screen).
- **New messages arrive by asking the server** every 8 seconds in a conversation and 20 in the list, only while the page is visible. Supabase Realtime can replace it once the project exists.
- **Expired offers** are closed when either side opens a page, because there is no scheduler. An expired offer can never be accepted, but its notice is written only then.
- **Contact details in chat** are delivered with a warning, while in a listing they block publishing. Does the founder want the same rule in both?
- **Not built:** photos in chat, reporting a message or a person (phase 6), deleting a conversation, a list of blocked people (unblock from the profile or the conversation).
- **Retention** of messages needs a period (Law 124/2024).
- **Conversations** show the latest 200 messages, the lists the latest 100 rows. There is no paging yet.
- **Follows and favourites** still have tables and no screens.

## Left open by phase 5

Questions 4 to 8 are still unanswered, so buying is switched off wherever the courier or SMS provider is `none`.

- **The courier is `MOCK`:** prices (300, 300 and 500 lekë by parcel size), days, tracking codes and scans are invented, and staff enters the scans by hand. The app refuses to start with it in staging or production.
- **The settlement file format is ours.** It assumes the courier pays the seller directly, pays us the fee, and keeps its shipping price. If the courier pays everything to us, the postings change and question 9 (Law 55/2020) comes first.
- **"Paid to the seller" means the courier reported it.** Nothing confirms that the seller received it.
- **Refused parcels:** the setting `refused_shipping_payer` is `platform`, so we carry both trips. Decision for the founder. A return is assumed to cost the same as the first trip.
- **Lost parcels:** the books claim the seller's share from the courier. Real compensation depends on the contract, and nothing pays the seller yet.
- **Our own values, to confirm:** 3 days to dispatch, 3 unconfirmed orders per person, 20 order attempts an hour, an agreed offer price holds for 48 hours after acceptance.
- **After a return, or when the seller or the deadline cancels, the item is hidden** until the seller publishes it again. When the buyer cancels it goes back on sale by itself.
- **No limit after refusals.** Nothing stops a person who keeps refusing parcels. The plan names a COD block; the rule needs a decision.
- **Reporting a problem** after delivery is phase 6. Until then the order page tells the buyer to write to the seller, and the order still closes by itself after 48 hours. Do not open to real buyers before phase 6.
- **No scheduler is connected** outside `pnpm dev`, which calls the worker once a minute. Orders also move when someone opens them.
- **Closing a settlement difference** files it with a note. It posts no correction; the debt stays visible in the books.
- **No email or SMS about an order** except the code. All other news is on the site only.
- **Unused so far:** the tables `shipping_zones` and `shipping_rates`, pickup points, printed labels, address book with more than one address.
- **Retention:** delivery addresses stay on orders. A period is needed (Law 124/2024).
