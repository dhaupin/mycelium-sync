### Added

- Per-client, per-route rate limits in D1 for `/sync/*` and `/api/health`, backed by `@creadev.org/security` `0.5.1` (`createRateLimiter` + `rate-limit-d1`) behind `functions/_middleware.ts` and `functions/_relay/route-limit.ts`; migration `0014_rate_limit_d1.sql` adds the `rate_limits.reset_at` column. The vendored Gistory handlers are untouched.
- `functions/_relay/package.json` + lockfile pin the edge dependency; the root `postinstall` and `prebuild` steps install it with `npm ci --prefix functions/_relay`.
- `npm run relay:limits:check` (part of `npm run relay:check`): drives the built worker with real SQLite behind `schema.sql` through every route limit, the window reset, preflight, key privacy, and the degrade-to-allow paths.
- DEPLOY.md and the security/relay docs describe the two rate-limit layers: one broad edge rule plus the per-route in-relay limits.
