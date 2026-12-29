# Changelog

All notable changes to mycelium-sync.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), [SemVer](https://semver.org/).

An entry is a file in `changelog.d/` - a `### <type>` heading and at least one bullet - not a line under `[Unreleased]`. One append point makes every second PR conflict on the same lines, so entries are files and `coreforge release cut <version>` folds them into the section it dates.

## [Unreleased]

## [0.2.0] - 2026-12-29

### Added
- A self-hosted Gistory relay at `mycelium-sync.creadev.org`: sync-only handshake, push, pull, and status routes vendored from Gistory `v1.2.0` (`27125938`), with the D1 migrations, a local health probe, and the migration/maintenance runners.
- A coreforge landing and docs for the relay, with the connect commands, the trust surface, and the Cloudflare runbook.
- Per-client, per-route rate limits in D1 for `/sync/*` and `/api/health`, backed by `@creadev.org/security` `0.5.1` (`createRateLimiter` + `rate-limit-d1`) behind `functions/_middleware.ts` and `functions/_relay/route-limit.ts`; migration `0014_rate_limit_d1.sql` adds the `rate_limits.reset_at` column. The vendored Gistory handlers are untouched.
- `@creadev.org/security` `0.5.1` is a root and `web/` dependency, so both Pages root settings and a cached install resolve it; nothing is installed under `functions/`.
- `npm run relay:limits:check` (part of `npm run relay:check`): drives the built worker with real SQLite behind `schema.sql` through every route limit, the window reset, preflight, key privacy, and the degrade-to-allow paths.
- DEPLOY.md and the security/relay docs describe the two rate-limit layers: one broad edge rule plus the per-route in-relay limits.
- A zero-dependency two-device live sync test (`npm run sync:live`, `scripts/live-sync.mjs`) over the real Gistory wire protocol: PBKDF2, AES-256-GCM, raw DEFLATE, handshake, push, pull, status, and write-auth guards. It runs against a throwaway `live-test-*` chain and keeps every secret in memory.
- `labs/reports/live-test-2026-12-28.md`: the recorded live evidence from the deployed relay, covering both the wire test (25 checks) and a two-device `mycelium forage` run.

## [0.1.0]

- Initial site, stamped from the coreforge shell.
