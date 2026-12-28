# mycelium-sync

A self-hosted [Gistory](https://github.com/dhaupin/gistory) relay for Mycelium
colonies. Foragers share encrypted receipts, claims, and colony state through
one small endpoint; the relay stores ciphertext and never sees a passphrase.

- Relay: <https://mycelium-sync.creadev.org>
- Symbiont guide: <https://docs.creadev.org/mycelium-sync/symbiont/>
- Site shell: [coreforge](https://coreforge.creadev.org)
- Upstream relay: Gistory `v1.2.0` (`27125938`), sync routes only

## Connect a forager

Create a chain once, then join every device with the same token and passphrase.

```bash
python -c "from mycelium.gistory import new_chain_id, new_write_secret, pairing_token; print(pairing_token(new_chain_id(), new_write_secret()))"

export MYCELIUM_FORAGE_TOKEN='GS1-...'
export MYCELIUM_FORAGE_PASSPHRASE='...'

mycelium forage join --relay https://mycelium-sync.creadev.org
mycelium forage claim plan.json --count 2
mycelium forage run plan.json --out ./haul --sign
mycelium forage publish ./haul --require-signature
mycelium forage status --relay https://mycelium-sync.creadev.org
```

The token and passphrase belong in a secret manager, never in a file. For
opt-in idle-cycle foraging, use a separate compute chain with
`MYCELIUM_SYMBIONT_TOKEN` and `MYCELIUM_SYMBIONT_PASSPHRASE`; the relay stays
blind and does not schedule work. See the
[symbiont guide](https://docs.creadev.org/mycelium-sync/symbiont/) and `DEPLOY.md`.

## Run locally

```bash
npm install
npm install --prefix web
npm run build
npm run relay:migrate:local
npm run relay:dev
curl -fsS http://localhost:8788/api/health
```

`relay:migrate:local` applies the migrations to Wrangler's local D1 state.
`relay:dev` serves the built site and `functions/` together.

## Run your own relay

The relay at <https://mycelium-sync.creadev.org> is our deployment, not a
protocol default. You can run the same code in your own Cloudflare account,
under your own domain, with your own D1 database. The short guide is
[docs/self-host.md](docs/self-host.md); the full Cloudflare runbook is
[DEPLOY.md](DEPLOY.md).

Self-hosting removes Creadev from the path, not Cloudflare. The relay still
stores ciphertext and metadata, and the passphrase stays on devices. If you
deploy the site as well as the API, edit `site.config.js` so the identity,
repository URL, and docs host point at your copy.

## Prove the relay

`npm run sync:live` runs a two-device test against the relay with no
dependencies. It creates a throwaway `live-test-*` chain, then two devices
handshake, push encrypted snapshots, pull and decrypt each other, and check the
roster and write-auth guards. Secrets are generated in memory and never
printed.

```bash
npm run sync:live                                  # deployed relay
node scripts/live-sync.mjs http://localhost:8788   # local relay:dev
```

Expect `25 checks passed, 0 failed` and exit 0. Maintenance removes
`live-test-*` chains after its grace window.

## Layout

```text
functions/          the sync relay, copied from Gistory v1.2.0; _middleware.ts and _relay/route-limit.ts are local additions
migrations/         D1 schema, copied with the relay; 0014_rate_limit_d1.sql is local
scripts/            db-migrate.mjs, db-maintain.mjs, check-route-limits.mjs (zero-dependency)
web/                coreforge landing (prestruct)
docs/               Jekyll docs, generated surfaces from site.config.js
site.config.js      the one identity file
wrangler.toml       local D1 binding only; production lives in Pages
```

The relay is vendored, not rewritten. `THIRD_PARTY_NOTICES.md` records the
Gistory commit, the local additions, and the licenses. The site is coreforge
1.11.3.

## Deploy

Cloudflare Pages, root `/`, build `npm run build`, output `web/dist`, one D1
binding named `GISTRY_DB`, and optionally your own domain. The full runbook,
including migrations and maintenance, is in `DEPLOY.md`.

## License

MIT. The vendored relay is MIT, copyright dhaupin / Gistory contributors.
