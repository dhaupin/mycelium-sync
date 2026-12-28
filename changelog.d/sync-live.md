### Added

- A zero-dependency two-device live sync test (`npm run sync:live`, `scripts/live-sync.mjs`) over the real Gistory wire protocol: PBKDF2, AES-256-GCM, raw DEFLATE, handshake, push, pull, status, and write-auth guards. It runs against a throwaway `live-test-*` chain and keeps every secret in memory.
- `labs/reports/live-test-2026-12-28.md`: the recorded live evidence from the deployed relay, covering both the wire test (25 checks) and a two-device `mycelium forage` run.
