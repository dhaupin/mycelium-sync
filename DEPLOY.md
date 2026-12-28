# Deploy mycelium-sync

This is the Cloudflare Pages runbook for the relay. The site and the API ship
as one project: Pages serves `web/dist` and `functions/` together.

## Prerequisites

- Node 20.19 or newer
- A Cloudflare account with Pages and D1
- The repository connected to a Pages project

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

- Connect this repository.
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

Settings -> Custom domains -> `mycelium-sync.creadev.org`. TLS is automatic.

## 6. Verify

```bash
curl -fsS https://mycelium-sync.creadev.org/api/health | jq .
```

Expect `ok: true`, `service: "mycelium-sync-relay"`, and `capabilities.sync:
true`. A missing or broken `GISTRY_DB` / `MYCELIUM_SYNC` answers 503 and names the failing check.

Then run the two-device wire test against the live relay:

```bash
npm run sync:live
```

It exits 0 on `25 checks passed, 0 failed`: two simulated devices handshake,
push, pull, and decrypt snapshots on a throwaway `live-test-*` chain, and the
roster and write-auth guards hold. The token, passphrase, and write secret are
generated in memory and never printed.

## 7. Edge rate limit

Create one rate-limit rule on the zone for `mycelium-sync.creadev.org`:
match `starts_with(http.request.uri.path, "/sync/")` or
`http.request.uri.path eq "/api/health"`, characteristics IP, 50 requests per
10 seconds, block for 10 seconds. Raise to 100/10s for a large group behind one
NAT.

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

- Gistory relay: `v1.2.0`, commit `27125938`
- coreforge: `1.10.4`
- wrangler: `4.177.0`
- TypeScript: `5.9.3`

`functions/sync/{handshake,pull,push,status}.ts` and the three `_shared`
modules are copied from that commit. `functions/api/health.ts` is a local
fork: it reports `service: "mycelium-sync-relay"` and no secrets capability.
