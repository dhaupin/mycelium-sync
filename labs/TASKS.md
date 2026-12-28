# Tasks

The rolling work log for mycelium-sync. Every session appends a dated entry.

## 2026-12-26 - relay foundation

- Stamped the coreforge shell for `mycelium-sync.creadev.org`.
- Vendored the Gistory `v1.2.0` (`27125938`) sync routes and migrations.
- Added `functions/api/health.ts` as a local fork with no secrets capability.
- Wrote the landing, relay, security, terms, privacy, and docs pages.
- Added the Cloudflare runbook, pins, and third-party notice.
- Next: deploy the Pages project and D1, then a `live-test-*` two-device smoke.

## 2026-12-28 - live relay proof

- Confirmed the Cloudflare Pages project and D1 binding are live at
  `https://mycelium-sync.creadev.org`: `/api/health` answers 200 with
  `service: "mycelium-sync-relay"`, `checks[d1].ok: true`, and
  `capabilities.sync: true`.
- Added `scripts/live-sync.mjs` (`npm run sync:live`), a zero-dependency
  two-device wire test over the real Gistory protocol: PBKDF2, AES-256-GCM,
  and raw DEFLATE, then handshake, push, pull, status, and write-auth guards.
  Live run on 2026-12-28: 25 checks passed, 0 failed.
- Ran a two-device `mycelium forage` smoke against the live relay on
  `live-test-*` chain `live-test-a5d7ce06-9002-4ae7-a484-39e1c1f4488b`: two
  devices joined, claimed distinct shards, signed and verified receipts,
  published, and both read head 6 with 2 devices, 2 claims, and 2 receipts.
- Evidence: `labs/reports/live-test-2026-12-28.md`.
- Open: the edge rate-limit rule (DEPLOY.md step 7) and `relay:maintain:remote`
  need Cloudflare credentials, which this workspace does not hold.

## 2026-12-28 - per-route rate limits in D1

- Added `functions/_middleware.ts` and `functions/_relay/route-limit.ts`: per-client, per-route limits in D1 for `/sync/*` and `/api/health`, counted with `@creadev.org/security` `0.5.1` (`createRateLimiter` + `rate-limit-d1`), pinned in the root `package.json` and `web/package.json`; the Pages build bundles it.
- Added migration `0014_rate_limit_d1.sql` (`rate_limits.reset_at`, additive) and updated `schema.sql`.
- Added `scripts/check-route-limits.mjs` (`relay:limits:check`, wired into `relay:check`): drives the built worker against real SQLite.
- Recorded the vendored vs added files in `THIRD_PARTY_NOTICES.md`, `DEPLOY.md`, and README; updated the relay/security docs and the landing Security page.
- Next: apply migration 0014 to production D1, then set the broad zone rule across `/sync/` and `/api/`.

## 2026-12-28 - the audit issues closed

- Adopted coreforge `1.11.3` (`coreforge update` rewrote `docs/apps.md` and
  `packs/README.md`: the app page now keeps the tool's namespace,
  `coreforge app add`, instead of the adopter's name) and synced every recorded
  pin - `README.md`, `THIRD_PARTY_NOTICES.md`, `DEPLOY.md`, the stamp.
- Moved the Node floor to `22.13`, not `22.5`: `node:sqlite` throws
  `ERR_UNKNOWN_BUILTIN_MODULE` on 22.5.0 and is unflagged from 22.13.0, checked
  against both binaries. `openSqlite` now says that instead of surfacing
  `Received protocol 'bun:'`.
- Restored the ledger's append-only triggers from Gistory `27125938` as
  `migrations/0015_payment_ledger_append_only.sql` (`0014` was already spent on
  the rate limits) and in `schema.sql`. `relay:migrate:check` now compares
  triggers as well as tables and indexes, and fails on exactly the drift the
  audit found.
- Recorded the two vendored `_shared` edits (`databaseFromEnv` /
  `D1BindingEnv`, the `MYCELIUM_SYNC` binding alias) in
  `THIRD_PARTY_NOTICES.md` and `DEPLOY.md`.
- Verified: `npm run check`, `relay:migrate:check` (17 migrations),
  `coreforge build`, `coreforge doctor` (0 fails).
- Next: 0015 applies to production D1 through `migrate.yml` when this lands on
  `main`.
