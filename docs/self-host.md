---
permalink: self-host/
layout: default
title: Run your own relay
description: Deploy mycelium-sync to your own Cloudflare account and point Mycelium at it.
---

# Run your own relay

The relay at `https://mycelium-sync.creadev.org` is one deployment. The same
code can run in your own Cloudflare account, under your own domain, with your
own D1 database. The protocol does not change; devices point at the URL you
give them.

A chain lives at one relay. A second relay does not see the first relay's chain
history unless you move the database or republish the receipts. This is not a
federated service.

## Why run one

- You do not want Creadev in the path, even though the relay stores only
  ciphertext.
- You want a lab or group relay with your own domain, retention, logs, and D1
  quotas.
- You want to test a relay change before using it with a real colony.

Self-hosting changes who operates the store, not what the store can see. The
relay still receives ciphertext and metadata. The passphrase, signing seed, and
plaintext stay on devices. See [What the relay sees]({{ '/security/' | relative_url }}).

Self-hosting on Cloudflare still puts Cloudflare in the path. If your trust
requirement excludes Cloudflare too, run the relay on infrastructure you
control; the repository's local `relay:dev` path is useful for a lab, but treat
it as development, not a hardened public service.

## Prerequisites

- Node.js 22.13 or newer, the version in `package.json` (`node:sqlite`
  is unflagged from 22.13).
- A Cloudflare account with Pages and D1.
- A domain if you do not want the `*.pages.dev` address. TLS is automatic.
- The detailed [DEPLOY.md](https://github.com/dhaupin/mycelium-sync/blob/main/DEPLOY.md)
  runbook. This page is the short path; the runbook is the reference for
  migrations, maintenance, and rate limits.

Replace each `<placeholder>` before running a command.

## 1. Get the code

```bash
git clone https://github.com/dhaupin/mycelium-sync.git
cd mycelium-sync
npm ci
npm run build
```

`npm run build` installs `web/` in its prebuild step and renders the site and
the relay assets together. If you only want the API, you still need the build
because Pages serves `web/dist` and `functions/` as one project.

## 2. Create and migrate D1

```bash
npx wrangler login            # or set CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID
npx wrangler d1 create <your-relay-db>
cp wrangler.deploy.example.toml wrangler.deploy.toml
```

Edit `wrangler.deploy.toml` and set both `database_name` and `database_id`.
The binding stays `GISTRY_DB`. This file is ignored by git and is used by the
migration and maintenance scripts; Pages keeps its own binding in the
dashboard.

```bash
npm run relay:migrate:remote
npm run relay:migrate:status
```

Apply migration `0014_rate_limit_d1.sql` before or with the deploy. The relay
degrades to allow if the column is missing, so an early deploy is safe but the
per-route limits stay inactive until the migration runs.

## 3. Create the Pages project

Connect your fork or copy to a Pages project with:

- Framework preset: none.
- Build command: `npm run build`.
- Build output directory: `web/dist`.
- Root directory: `/` or `web`.

With root `/`, Pages serves the canonical `functions/` directory. With root
`web`, the build copies `functions/` into `web/functions/`. Either setting
deploys the same relay; keep the root, build command, and output paired.

Add the D1 binding named `GISTRY_DB` to both production and preview, then
redeploy. The functions also accept `MYCELIUM_SYNC` or `MYCELIUM_SYNC_DB`; pick
one name and use it everywhere.

## 4. Make the site yours

The repository's `site.config.js` carries the Creadev identity, repository URL,
and docs host. If you deploy the site, edit it before building:

- `url`: your relay URL.
- `repo`: your fork or copy.
- `maker` and `org`: your name and link.
- `docs.url`, `docs.host`, and `docs.baseurl`: your docs location, or disable
  the docs block if you do not publish them.

Run `npm run sync` after editing so the generated theme, manifest, and docs
surfaces agree, then `npm run build` again. The API does not need the site, but
a site that still claims another operator is a bad front door.

## 5. Add a domain and verify

Add a custom domain in Pages if you want one. TLS is automatic. Then:

```bash
curl -fsS https://<your-domain>/api/health | jq .
node scripts/live-sync.mjs https://<your-domain>
```

Expect `ok: true`, `service: "mycelium-sync-relay"`, and `capabilities.sync:
true` from health. The wire test should finish with `25 checks passed, 0
failed`. It creates a throwaway `live-test-*` chain; maintenance removes those
after the grace window.

For a local lab relay:

```bash
npm run relay:migrate:local
npm run relay:dev
node scripts/live-sync.mjs http://localhost:8788
```

## 6. Point clients at it

Every client command accepts `--relay`, and the environment variable is the
default for the session:

```bash
export MYCELIUM_FORAGE_RELAY='https://<your-domain>'

mycelium forage join --relay "$MYCELIUM_FORAGE_RELAY"
mycelium forage status --relay "$MYCELIUM_FORAGE_RELAY"
```

The `mycelium-sync` relay URL on this site is our deployment, not a protocol
default. A chain created at one relay is not automatically available at
another; test with a throwaway chain before moving a real colony.

## 7. Operate it

- **Upgrades:** pull the new code, run `npm ci`, `npm run build`, and apply
  migrations before or with the deploy. Read the changelog and `DEPLOY.md`.
- **Maintenance:** run `npm run relay:maintain:remote` periodically, or use the
  GitHub Actions lane with your own Cloudflare secrets. It never deletes a real
  chain.
- **Rate limits:** configure both layers. The edge rule is a coarse fence on
  your zone; the in-relay limits are per client and per route in D1. The full
  tables and limits are in `DEPLOY.md`.
- **Backups and retention:** you own the D1 database. Export or snapshot it on
  the schedule your lab needs. The relay is append-only, but maintenance still
  prunes old snapshots and stale devices.
- **Credentials:** the relay has no passphrase to configure. The write secret
  is created by a device when it creates a chain and travels in the pairing
  token and the handshake/push requests. Do not put a passphrase or write
  secret in a repository file.

## When not to self-host

If you only need a place to try a foray, use the hosted relay. If you need a
relay that never touches a third-party network, self-hosting on Cloudflare does
not meet that requirement; use infrastructure you control and treat the local
development path as a starting point, not a finished service.
