# Marketplace for occasion wear in Albania

Phase 5 of 9 (orders and cash on delivery). Needs Node 24 and pnpm 11. Docker is not needed for local work.

```
pnpm install
pnpm dev
```

Open http://localhost:3000. Component gallery: http://localhost:3000/design (local and test only).
Sign-in and SMS are MOCK locally; codes are written to `.local/sms.log`.
Uploaded photos are MOCK storage: files in `.local/photos`.
The courier is MOCK: a staff member plays it on `/operacionet`. No parcel moves and no money changes hands.
To open the moderation and operations pages: `pnpm staff <username>` while `pnpm dev` is running.
Try a whole order with three accounts: one sells, one buys, one is staff.
To reset local data, stop the server and delete `.local/pg` and `.local/photos`.
Seed pictures are drawn by `scripts/make-placeholders.ts` and belong to this project.
Commands and rules: [CLAUDE.md](CLAUDE.md). Plan: [docs/PLAN.md](docs/PLAN.md).
