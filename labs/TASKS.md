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
