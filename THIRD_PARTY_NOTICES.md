# Third-party notices

## Gistory relay

The files under `functions/sync/`, `functions/_shared/`, `functions/api/health.ts`
(modified), `migrations/`, `schema.sql`, and `scripts/db-*.mjs` are derived
from [dhaupin/Gistory](https://github.com/dhaupin/Gistory) at tag `v1.2.0`,
commit `27125938`.

Three vendored files carry a local edit. Two are the D1 binding alias:

- `functions/_shared/sync.ts` (modified) adds `D1BindingEnv` and
  `databaseFromEnv()`, which accept the upstream `GISTRY_DB` binding or this
  deployment's `MYCELIUM_SYNC` / `MYCELIUM_SYNC_DB`.
- `functions/_shared/guards.ts` (modified) calls `databaseFromEnv(context.env)`
  where upstream reads `GISTRY_DB` directly.

A re-vendor must keep the alias or the guard loses its database binding.

The third is `scripts/db-migrate.mjs` (modified), and it is a correctness fix,
not a binding alias:

- `checkSchemaParity()` compares `trigger` rows as well as `table` and `index`.
  The ledger's append-only guarantee lives only in the
  `payment_ledger_no_update` / `payment_ledger_no_delete` triggers, so a parity
  check that read tables and indexes called a tree without them equal to one
  with them. `relay:migrate:check` is the gate that keeps `schema.sql` and
  `migrations/` in step, and it was blind to exactly the objects that carry the
  promise.
- `openSqlite()` names the Node version when neither binding resolves
  (`node:sqlite` is unflagged from 22.13) instead of rethrowing the `bun:sqlite`
  resolution error.

Upstream's `scripts/db-migrate.mjs` is identical at `v1.2.0` and `v1.3.0`, so
this edit is ours to carry on every re-vendor until it is sent upstream.

`functions/api/health.ts` is a local fork, not a copy: it reads the same
`databaseFromEnv()` alias, reports `service: "mycelium-sync-relay"`, and answers
`oneTimeSecrets`, `objectStorage`, `turnstile`, and `backgroundWake` as `false`
rather than probing bindings this deployment does not configure.
`migrations/0015_payment_ledger_append_only.sql` is Gistory's
`0014_payment_ledger_append_only.sql` under a local number: `0014` here is the
per-route rate limits, which production already applied. The DDL is verbatim;
only the header comment records the renumbering.

mycelium-sync additions that are not from Gistory: `functions/_middleware.ts`,
`functions/_relay/` (`route-limit.ts`),
`migrations/0014_rate_limit_d1.sql`, `scripts/check-route-limits.mjs`, and the
`rate_limits.reset_at` column in `schema.sql` (additive; the vendored handlers
and columns are unchanged).

## Pin review, 2026-12-30

Gistory moved to `v1.3.0` (`524ebdb8`) and the relay stays at `v1.2.0`
(`27125938`). The comparison is the reason, so nobody has to redo it: 44 files
changed between the two tags and **none of them** is under `functions/`,
`migrations/`, `schema.sql`, or `scripts/db-*`. The release is the Python
client, the shared sync conformance vectors, `src/sync/agent.ts`, and a publish
lane. Every file this tree vendors was byte-compared against `v1.3.0`; the four
`functions/sync/*` handlers, `_shared/push-fanout.ts`, all fifteen migration
files, `schema.sql` (minus the `reset_at` column), and
`scripts/db-maintain.mjs` are identical, and the three files that differ are the
documented edits above.

A re-vendor is therefore a no-op on the relay surface. Revisit when a release
touches `functions/` or `migrations/`, which is also when the trigger-parity
edit in `scripts/db-migrate.mjs` should be offered upstream.

MIT License

Copyright (c) 2026 dhaupin

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## @creadev.org/security

`functions/_relay/route-limit.ts` counts the per-route limits with
[@creadev.org/security](https://github.com/dhaupin/appstruct/tree/main/lib/security)
`0.6.0` (`rate-limit` and `rate-limit-d1`), pinned in the root
`package.json` and in `web/package.json`, and bundled into the Pages worker. It
brings `@creadev.org/db` `0.4.0` as a dependency (type-only in the bundled code).

The relay imports only those two modules, and `dist/rate-limit.js` and
`dist/rate-limit-d1.js` are byte-identical in `0.5.1` and `0.6.0`, so the pin
moved for the advisories and not for behaviour: `0.5.2` fixed `sanitizeUrl`
letting a backslash through as an authority and `sanitizeHtml` accepting a
named-entity scheme, and `0.6.0` stopped `buildCorsHeaders` sending a wildcard
when no allowlist was given. This tree calls none of the three, which is why the
jump to `0.6.0` costs nothing; a future use of `buildCorsHeaders` must pass
`allowedOrigins` explicitly.

`package.json` also overrides `ws` to `8.23.4`. `wrangler` `4.177.0` (the latest)
pulls `ws` `8.23.1` through `miniflare`, and both open advisories are fixed in
`8.23.2`; the override is the fix until `wrangler` ships a newer `ws`. `ws` is
dev-only and never bundled into the worker, so this is a clean audit, not a
runtime patch.

MIT License

Copyright (c) 2026 dhaupin

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## coreforge

The site shell is [coreforge](https://github.com/dhaupin/coreforge) 1.11.3,
MIT, copyright Creadev.org.
