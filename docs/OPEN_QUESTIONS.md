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
