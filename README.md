# The Senduk: marketplace for occasion wear in Albania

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
Photo sources and licences: [docs/PHOTOS.md](docs/PHOTOS.md).
Commands and rules: [CLAUDE.md](CLAUDE.md). Plan: [docs/PLAN.md](docs/PLAN.md).

## Demo

https://enireida.github.io/the-senduk/ shows the look with seed items only. Browsing, search and filters work; accounts, selling, messages and orders do not, because they need the server.
To refresh it: `pnpm build`, keep `pnpm start:test` running, run `pnpm demo`, then put the contents of `.local/demo-site` on the `gh-pages` branch.
