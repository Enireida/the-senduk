# Open questions

Nothing here may be guessed in code. Until answered, the default applies behind a setting or a mock.

## Blocks phase 1

| # | Question | Default if you agree |
|---|---|---|
| 1 | Where does the repository live? | new repository at `C:\Users\reida\Projects\senduk`, outside OneDrive |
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

- **Supabase was never contacted.** The auth adapter is written and type-checked only. It needs a project (EU) or Docker with the Supabase CLI. Until then sign-in is `MOCK`.
- **SMS provider** is not chosen. `MOCK` locally; phone verification is unavailable elsewhere.
- **Not built yet:** password reset, staff MFA, account export and deletion.
- **CSP** still allows inline scripts, because Next.js needs nonces for a strict policy. Phase 8.
- **Sentry** is not installed: it needs an account.
- **Background jobs:** the outbox table exists, the worker does not. Scheduler choice (pg_cron or Vercel Cron) is untested.
- **CI** has never run on GitHub: there is no remote yet.
- **Terms and privacy pages** do not exist, although registration asks for acceptance. Needed, reviewed by a lawyer, before any real user.
- **Albanian text** needs the founder's review.
- **Windows with Avast and McAfee:** several bundled Chromium shells at once froze loopback traffic, so local browser tests use Edge.

## Left open by phase 2

- **Photo storage is `MOCK`** (files on disk). The Supabase Storage adapter waits for the project; `STORAGE_PROVIDER=none` elsewhere, where upload answers "not active yet".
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
