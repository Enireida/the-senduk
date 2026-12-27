# Hosting

Prepared on 2026-12-27, **not run on a real host yet**: no account exists. The site starts with 0 items and 0 people. Nothing here adds any.

## What was tested, and what was not

| Part | State |
|---|---|
| Tables on a database where we are not the superuser | tested on local PostgreSQL 17 with Supabase-like roles |
| Photo storage adapter | tested against a stand-in server. `pnpm host` proves it on the real project |
| Sign-in, email links, Google | written, never run against Supabase |
| Netlify build, `src/proxy.ts` and the visitor address header there | not run |

## Costs and limits, read on 2026-12-27. Check them again before paying

- **Netlify** free: 300 credits; a production deploy costs 15. Functions run in Ohio; choosing Frankfurt needs a paid plan. With the database in Frankfurt each query then crosses the ocean, so expect slow pages on the free plan. Its terms on commercial use were not confirmed.
- **Vercel** free (Hobby) is for personal, non-commercial use only, so it does not fit a marketplace.
- **Supabase** free: 500 MB database, 1 GB files, no backups, paused after a week without use. Enough for a trial, not for real people's orders. Pro starts at $25 a month and keeps daily backups for 7 days.
- **Email:** Supabase's own sender writes only to members of the project's team, 2 messages an hour. Real people need an SMTP provider and a domain.

## Steps for the founder

1. **Supabase:** create a project in the EU (Frankfurt). Keep the database password in a password manager.
2. In **Authentication**: keep "Confirm email" on. Turn **off** new sign-ups. They stay off until the list at the end is done.
3. Copy `.env.example` to `.env.hosting` and fill it in on your own computer. Do not paste the keys in a chat or commit them.
4. `pnpm host --apply` creates the tables and the private photo bucket. It refuses a database that already holds something else. `pnpm host` checks everything again whenever you like.
5. **Netlify:** import the GitHub repository. Put the same values in Environment variables, keys marked as secret. Turn deploy previews off, because the repository is public.
6. After the first deploy put the real address in `APP_URL`, and in Supabase under Authentication > URL configuration: site URL, and redirect URL `<address>/api/auth/callback**`. Deploy again.
7. Check on the live address: `/api/health` says ok, sign-up says it is closed, sign-in and "forgot password" work for one account made by hand in Supabase, and `rate_limits` holds real visitor addresses rather than `local`.

A new migration is applied with `pnpm host --apply` before the code that needs it is deployed.

## Before strangers may sign up

- [ ] **SMS provider.** Without it nobody can confirm a phone, and without a confirmed phone nobody can publish an item. This rule stays.
- [ ] **Moderation with MFA** (phase 6). Until then staff pages are closed on any host, so nobody could take down a bad item.
- [ ] **Terms and privacy** reviewed by a lawyer; business name, NIPT and contact address filled in.
- [ ] **Email** through an SMTP provider with our own domain.
- [ ] **Courier** for buying. Until then the site shows items and messages, and buying says "not active yet".
- [ ] **Scheduler** that calls `POST /api/worker`, once buying is on.
- [ ] Paid database plan with backups, and one restore tried.
- [ ] Founder's written approval of the launch and its costs.
