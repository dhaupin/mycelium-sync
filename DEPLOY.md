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

## 7. Edge rate limit

Create one rate-limit rule on the zone for `mycelium-sync.creadev.org`:
match `starts_with(http.request.uri.path, "/sync/")` or
`http.request.uri.path eq "/api/health"`, characteristics IP, 50 requests per
10 seconds, block for 10 seconds. Raise to 100/10s for a large group behind one
NAT.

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
