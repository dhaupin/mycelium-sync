### Security

- `@creadev.org/security` is pinned at `0.6.0` in the root and `web/` manifests. The relay imports only `rate-limit` and `rate-limit-d1`, whose files are byte-identical in `0.5.1` and `0.6.0`, so the pin carries `0.5.2`'s `sanitizeUrl`/`sanitizeHtml` fixes and `0.6.0`'s closed-by-default CORS without changing behaviour here.
- `package.json` overrides `ws` to `8.23.4`. `wrangler` `4.177.0` still pulls `ws` `8.23.1` through `miniflare`, where GHSA-rx28-c24h-x234 and GHSA-w7p6-25gg-jppr are open and fixed in `8.23.2`. `npm audit` goes from 3 high to 0. `ws` is dev-only and never bundled.

### Changed

- `scripts/db-migrate.mjs` is recorded as the third vendored file with a local edit, in `THIRD_PARTY_NOTICES.md` and `DEPLOY.md` as the repository rule requires. It was carrying an undocumented trigger-parity fix: `checkSchemaParity()` compared tables and indexes only, so `relay:migrate:check` passed a tree with no `payment_ledger_no_update` trigger, which is the only place the append-only promise exists.
- Recorded the Gistory `v1.2.0` -> `v1.3.0` comparison: 44 files changed, none under `functions/`, `migrations/`, `schema.sql`, or `scripts/db-*`, so the relay pin stays at `v1.2.0` and a re-vendor would be a no-op.
