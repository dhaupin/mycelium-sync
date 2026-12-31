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

## 2026-12-30 - cross-repo pass: pins, advisories, vendored record

- Compared the vendored Gistory pin `v1.2.0` (`27125938`) against `v1.3.0`
  (`524ebdb8`): 44 files changed, **none** under `functions/`, `migrations/`,
  `schema.sql`, or `scripts/db-*`. Byte-compared every vendored file against
  `v1.3.0`; the four `functions/sync/*` handlers, `_shared/push-fanout.ts`, all
  fifteen migrations, `schema.sql` (minus `reset_at`), and
  `scripts/db-maintain.mjs` are identical. The pin stays at `v1.2.0`, and a
  re-vendor would be a no-op on the relay surface.
- Found `scripts/db-migrate.mjs` carrying an undocumented local edit: the
  trigger-parity check and the `openSqlite` error. The repository rule says a
  vendored edit is recorded in both notice files, so it is now the third
  divergence in `THIRD_PARTY_NOTICES.md` and `DEPLOY.md`, with the reason the
  trigger rows matter (the append-only pair lives nowhere else).
- Moved `@creadev.org/security` `0.5.1` -> `0.6.0` in the root and `web/` pins.
  Only `rate-limit` and `rate-limit-d1` are imported and both are byte-identical
  across the versions, so this is advisories only: `0.5.2` fixed a backslash
  authority bypass in `sanitizeUrl` and a named-entity scheme in
  `sanitizeHtml`; `0.6.0` stopped `buildCorsHeaders` sending an unrequested
  wildcard.
- `npm audit` reported 3 high: `ws` `8.23.1` through `wrangler` -> `miniflare`,
  fixed in `8.23.2`. `wrangler` is already at the latest `4.177.0`, so a root
  `overrides` entry pins `ws` `8.23.4`. `npm audit` is now 0.
- Verified: `npm run check` (39 gates, route limits still pass), `coreforge
  doctor` 0 fails, live `/api/health` 200 with `capabilities.sync: true`.
- `0.2.0` was cut upstream (2026-12-29) while this pass ran, which turned the
  coreforge changelog gate red on `main`: `package.json: "files" does not carry
  CHANGELOG.md`. The gate's comment says a manifest with no `files` field ships
  the whole tree, so the notes go with it, but the caller passes
  `Array.isArray(pkg.files) ? pkg.files : []`, so "no field" arrives as an empty
  list and fires the finding. This tree is `private` and publishes nothing, so
  the honest state ("ships nothing") has no representation. `files:
  ["CHANGELOG.md"]` is the smallest declaration that satisfies it, and
  `DEPLOY.md` says why it is there and when to drop it. `coreforge doctor` is
  49/0 again. The same experiment here cut `0.2.0` by hand first and hit the
  three docs frontmatter `version:` pages, the same census trap mycelium hits;
  reverted, then rebased onto the upstream cut.
- Ran the pair end to end locally (`labs/reports/local-e2e-2026-12-30.md`):
  `wrangler pages dev` on 8788 over 17 local migrations, then
  `scripts/live-sync.mjs` (25/25) and the real CLI - `mycelium 0.5.2` on
  `gistory-sync 1.3.0` - joining, claiming distinct shards, running signed
  receipts, publishing, and reading head 6 with 2 devices, 2 claims, and 2
  receipts from both sides. Same numbers as the 2026-12-28 production run, so
  the 1.3.0 client still speaks the vendored `v1.2.0` handlers and the
  rate-limit middleware does not disturb a colony. Production D1 was not
  touched.

## 2026-12-31 - 429 burst, client backoff, and the colony store

- Spent the budgets on purpose against `wrangler pages dev` on local D1
  (`labs/reports/burst-2026-12-31.md`). The brief said "100 per 10 s"; the code
  is minute windows, and the tightest budget is the vendored handshake at 20 per
  device per minute. 26 handshakes gave 20 × 200 then 6 × 429 with
  `Retry-After: 60`; 130 pushes gave 120 applied and 10 × 429; one more push
  with retries on slept 58 s and appended seq 121. The local D1 file then held
  121 rows with 121 distinct seqs from 1 to 121: a refused push is not applied
  and a retried push lands once.
- The burst found a client defect, not a relay one: mycelium's retry ceiling was
  5 s against a 60 s window, so a throttled client spent its budget inside the
  window that throttled it. Fixed on the client (mycelium PR #336) with the
  ceiling at one window; the same call now waits 60 s and recovers.
- Built the client-side colony store from issue #22 on the same branch: a local
  journal plus checkpoint per colony that survives a restart and is readable by
  a second process, wired into `forage join/status/claim/publish/devices` and
  read by `forage store`. The relay needs no change for it; the store records
  what the relay already returns.
- Logged, not fixed: the relay exposes no server time (`serverSeq` but no
  `now`), so a device whose clock is ahead writes claim `expires` values that
  outlive the lease it asked for and peers honor them. Candidates are a `now`
  field in the handshake payload (vendored, so it needs a divergence note) or a
  client-side read of the HTTP `Date` header, which `gistory-sync` does not
  expose today.
- The per-route buckets key on `CF-Connecting-IP`, which local dev does not set,
  so this run exercised the vendored per-device and per-chain buckets only. The
  per-IP buckets stay covered by `scripts/check-route-limits.mjs` and production.
