# Deploy mycelium-sync

This is the Cloudflare Pages runbook for the relay. The site and the API ship
as one project: Pages serves `web/dist` and `functions/` together.

The steps below use the hosted deployment's names as examples. They work for
your own account, database, and domain; substitute your values. For the short
self-hosting path and the trust boundary, see
[docs/self-host.md](docs/self-host.md).

## Prerequisites

- Node.js 22.13 or newer (`package.json` engines; `node:sqlite` is
  unflagged from 22.13)
- A Cloudflare account with Pages and D1
- The repository, or your fork, connected to a Pages project

## 1. Create the database

```bash
npx wrangler d1 create mycelium-sync
```

Copy the printed `database_id` into a local `wrangler.deploy.toml` (ignored by
git):

```bash
cp wrangler.deploy.example.toml wrangler.deploy.toml
# paste database_id
```

## 2. Apply the migrations

```bash
npm run relay:migrate:remote
```

The runner applies numbered files in order and records a checksum per file.
Never edit an applied migration. `npm run relay:migrate:check` builds a fresh
in-memory database and checks `schema.sql` against the migration history.

## 3. Create the Pages project

- Connect this repository or your fork.
- Framework preset: none.
- Build command: `npm run build`
- Build output directory: `web/dist`
- Root directory: `/` or `web`

With root `/`, Pages uses the canonical `functions/` and output `web/dist`.
With root `web`, the web prebuild copies `functions/` to `web/functions/` and
the output is `dist`; either setting deploys the same relay. Pick one and keep
the build command/output pair consistent.

## 4. Bind D1

Settings -> Bindings -> Add -> D1 database:

- Variable name: `GISTRY_DB` (the functions also accept `MYCELIUM_SYNC` or `MYCELIUM_SYNC_DB`; use one and keep it consistent)
- Database: the one from step 1

Add the binding to production and preview, then redeploy. No real database id
belongs in this repository.

## 5. Custom domain

Settings -> Custom domains -> `<your-domain>`, or use the `*.pages.dev`
address. TLS is automatic.

## 6. Verify

```bash
curl -fsS https://<your-domain>/api/health | jq .
```

Expect `ok: true`, `service: "mycelium-sync-relay"`, and `capabilities.sync:
true`. A missing or broken `GISTRY_DB` / `MYCELIUM_SYNC` answers 503 and names the failing check.

Then run the two-device wire test against the live relay:

```bash
node scripts/live-sync.mjs https://<your-domain>
```

It exits 0 on `25 checks passed, 0 failed`: two simulated devices handshake,
push, pull, and decrypt snapshots on a throwaway `live-test-*` chain, and the
roster and write-auth guards hold. The token, passphrase, and write secret are
generated in memory and never printed.

## 7. Rate limits: edge and in-relay

The relay uses two layers. The edge rule is the coarse outer fence; the
in-relay limits are per route.

**Edge (one zone rule).** The free Cloudflare plan allows one zone rate-limit
rule. Make it broad across the relay's paths on your zone: match
`starts_with(http.request.uri.path, "/sync/")` or
`starts_with(http.request.uri.path, "/api/")`, characteristics IP, 50 requests
per 10 seconds, block for 10 seconds. Raise it for a large group behind one
NAT.

**In-relay (D1, per client per route).** `functions/_middleware.ts` wraps every
Functions route (`_routes.json` includes only `/sync/*` and `/api/*`; static
assets never reach it) and calls `functions/_relay/route-limit.ts`. Counting
uses `@creadev.org/security` (`createRateLimiter` + its D1 store,
`rate-limit-d1`), declared in the root and `web/` `package.json` files. It is a
normal dependency, not something installed under `functions/`: a Pages project
rooted at `web` installs only `web/`, and a cached build can skip the root
install, and either leaves the bundled import unresolvable. The vendored
Gistory handlers are untouched.

| Route | Method | Limit per client IP per minute |
| --- | --- | --- |
| `/api/health` | GET | 120 |
| `/sync/handshake` | POST | 30 |
| `/sync/push` | POST | 240 |
| `/sync/pull` | GET | 600 |
| `/sync/status` | GET | 600 |
| other method or path under `/sync/*`, `/api/*` | any | 120 |

- A refused request gets `429`, JSON `{ error, retryAfterMs }`, `Retry-After`,
  `X-RateLimit-Limit`, `X-RateLimit-Remaining: 0`, the CORS headers, and
  `Access-Control-Expose-Headers` so a browser can read `Retry-After`.
- Keys are `route-<bucket>:` plus the first 32 hex characters of
  `SHA-256(CF-Connecting-IP)`; the raw address is not written to these buckets.
  A missing `CF-Connecting-IP` header (local dev, tests) charges no bucket.
  `OPTIONS` preflight is never counted.
- The limit degrades to allow when the D1 binding is missing or the store
  throws, the same rule the vendored guards follow.
- `migrations/0014_rate_limit_d1.sql` adds `rate_limits.reset_at` for the
  package's D1 store (existing rows default to 0). Apply it with
  `npm run relay:migrate:remote` before or with the deploy; if the column is
  missing the store errors and the middleware allows, so a deploy before the
  migration is safe but inactive.
- Cleanup stays on `window_start`: the vendored guards sweep every 256
  admissions and `scripts/db-maintain.mjs` sweeps daily. The package's
  `pruneRateLimits()` is not called: it deletes by `reset_at < before`, which
  would remove active vendored buckets (their `reset_at` is the default 0).
- `npm run relay:limits:check` drives the built worker (with real SQLite behind
  `schema.sql`) through every limit, the window reset, preflight, key privacy,
  and the degrade paths. It runs as part of `npm run relay:check` and needs
  Node 22.13+ for `node:sqlite` (unflagged from that release).

Keep the vendored `/sync/*` limits in `functions/_shared/guards.ts` too: they
are per chain and per device (handshake 20/min per device id + IP, push
120/min per device, pull/status 240/min per device id + IP, one 1200/min per-IP
flood bucket across sync routes, plus per-chain byte budgets). The new layer
adds the per-route per-IP ceiling and covers `/api/health`.

## Migrations from GitHub Actions

`.github/workflows/migrate.yml` mirrors Gistory's lane:

- **Actions -> Migrate D1 -> Run workflow** defaults to a dry run that reports
  pending migrations without writing. Untick *dry run* to apply.
- A push to `main` that touches `migrations/`, `schema.sql`, or the runner
  applies automatically.

Add these as **Environment secrets** under `production`
(Settings -> Environments -> production -> Environment secrets):

- `CLOUDFLARE_API_TOKEN` - Account > D1 Database > Edit, scoped to one account
- `CLOUDFLARE_ACCOUNT_ID` - the account that owns the database
- `CLOUDFLARE_D1_DATABASE_ID` - the D1 Database ID, not the database name

The workflow recreates the gitignored `wrangler.deploy.toml` from those values,
shows the migration status, applies pending files, re-runs the schema-parity
check, and probes `/api/health`. The `verify` job runs the relay typecheck,
functions bundle, and migration-history check on the same commit first.

## Maintenance from GitHub Actions

`.github/workflows/maintenance.yml` mirrors Gistory's lane:

- Daily at **03:17 UTC**, and manually from **Actions -> Maintain D1**.
- Manual dispatch defaults to a dry run; `census` is a read-only byte map.
- It prunes expired rate-limit buckets, keeps the newest 5 blobs per chain,
  removes `live-test-*` debris after the grace window, drops devices unseen for
  90 days, and drops stale push subscriptions. It never deletes a real chain.
- `verify` re-runs the relay checks, migration history check, and the
  maintenance SQL self-check before the production job can run.

It uses the same `production` environment and the same three Cloudflare secrets
as the migration lane.

## Maintenance

The relay is append-only. Run the maintenance job periodically:

```bash
npm run relay:maintain:remote -- --status   # report only
npm run relay:maintain:remote
```

It prunes old rate-limit buckets, keeps the newest snapshots per chain, drops
stale devices and wake targets, and removes `live-test-*` chains after the test
window. It never deletes a real chain; there is no delete endpoint.

## Local development

```bash
npm install
npm install --prefix web
npm run build
npm run relay:migrate:local
npm run relay:dev
```

The local project serves at `http://localhost:8788`; the D1 state lives under
`.wrangler/` and is ignored.

## Pins

- Gistory relay: `v1.2.0`, commit `27125938` (re-checked against `v1.3.0` on
  2026-12-30; that release touches nothing under `functions/`, `migrations/`,
  `schema.sql`, or `scripts/db-*`, so the pin stays - see `THIRD_PARTY_NOTICES.md`)
- coreforge: `1.11.3`
- wrangler: `4.177.0`
- TypeScript: `7.1.2`
- @creadev.org/security: `0.6.0` (a root dependency, also declared in
  `web/package.json` for the cached Pages install; brings @creadev.org/db
  `0.4.0`, type-only in the bundled code)
- `package.json` `files` carries `CHANGELOG.md` and nothing else. The tree is
  `private` and publishes nothing, so the field is inert; it exists because
  coreforge's changelog gate reads `Array.isArray(pkg.files) ? pkg.files : []`
  and so cannot tell "no `files` field, ship the tree" from "declared empty
  list". Once a release is dated, a private manifest with no `files` field fails
  `coreforge doctor`. Drop the field when the gate learns about `private`.
- ws: `8.23.4` via a root `overrides` entry. `wrangler` `4.177.0` still pulls
  `ws` `8.23.1` through `miniflare` and both open advisories are fixed in
  `8.23.2`; drop the override when `wrangler` ships a newer `ws`. `npm audit`
  must stay at 0

`functions/sync/{handshake,pull,push,status}.ts` and the three `_shared`
modules are copied from that commit. Two `_shared` modules carry one local edit:
`sync.ts` adds `databaseFromEnv()`/`D1BindingEnv` and `guards.ts` calls it, so
the relay reads the `MYCELIUM_SYNC` binding as well as upstream's `GISTRY_DB`.
Keep that alias on a re-vendor. `functions/api/health.ts` is a local fork: it
reports `service: "mycelium-sync-relay"` and no secrets capability.

`scripts/db-migrate.mjs` is the third vendored file with a local edit, and it is
a correctness fix: `checkSchemaParity()` now compares triggers as well as tables
and indexes, because the ledger's append-only guarantee exists only as the
`payment_ledger_no_update` / `payment_ledger_no_delete` triggers. Upstream is
identical at `v1.2.0` and `v1.3.0`, so the edit has to be re-applied on any
re-vendor until it is sent upstream.

`migrations/0015_payment_ledger_append_only.sql` is Gistory's `0014` under a
local number, because `0014` here is the per-route rate limits and production
already applied that number. The DDL is verbatim, and `npm run
relay:migrate:check` compares triggers as well as tables and indexes so the
append-only pair cannot go missing again.

Local additions, not from Gistory: `functions/_middleware.ts`,
`functions/_relay/route-limit.ts`, `migrations/0014_rate_limit_d1.sql`,
`scripts/check-route-limits.mjs`, the `rate_limits.reset_at` column in
`schema.sql`, and the root `@creadev.org/security` dependency (also in
`web/package.json`) that the Pages build bundles. All additive; the vendored
handlers are unchanged.
