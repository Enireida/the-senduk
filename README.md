# Marketplace for occasion wear in Albania

Phase 1 of 9 (foundation). Needs Node 24 and pnpm 11. Docker is not needed for local work.

```
pnpm install
pnpm dev
```

Open http://localhost:3000. Component gallery: http://localhost:3000/design (local and test only).
Sign-in and SMS are MOCK locally; codes are written to `.local/sms.log`.
To reset local data, stop the server and delete `.local/pg`.
Seed pictures are drawn by `scripts/make-placeholders.ts` and belong to this project.
Commands and rules: [CLAUDE.md](CLAUDE.md). Plan: [docs/PLAN.md](docs/PLAN.md).
