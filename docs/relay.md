---
permalink: relay/
layout: default
title: Connect a forager
description: Create a colony, join a device, claim shards, run a foray, and publish signed receipts.
---

# Connect a forager

## Create the chain

The pairing token carries a chain id and a write secret. The passphrase is
separate and must not travel in the token.

```bash
python -c "from mycelium.gistory import new_chain_id, new_write_secret, pairing_token; print(pairing_token(new_chain_id(), new_write_secret()))"
```

Store the printed `GS1-...` token and the passphrase in a secret manager.
The first handshake creates the chain; a later device cannot take it over
with a different write secret.

## Join and forage

```bash
export MYCELIUM_FORAGE_TOKEN='GS1-...'
export MYCELIUM_FORAGE_PASSPHRASE='...'

mycelium forage join --relay https://mycelium-sync.creadev.org
mycelium forage claim plan.json --count 2 --expires-minutes 15
mycelium forage run plan.json --out ./haul --shard <shard> --sign
mycelium forage publish ./haul --require-signature
mycelium forage status --relay https://mycelium-sync.creadev.org
```

These examples use the hosted relay. For your own deployment, pass
`--relay https://<your-domain>` or set `MYCELIUM_FORAGE_RELAY`; see
[Run your own relay]({{ '/self-host/' | relative_url }}).

`claim` orders free shards by this device's hash priority and skips a live
lease. `run --shard` executes only the units this device claimed. `publish`
merges the receipts into the colony and refuses an unsigned one.

## Opt-in compute

`mycelium forage symbiont` uses a separate compute chain by default. Keep its
`MYCELIUM_SYMBIONT_TOKEN` and `MYCELIUM_SYMBIONT_PASSPHRASE` distinct from the
primary colony's credentials, and see
[Run a symbiont compute chain]({{ '/symbiont/' | relative_url }}).

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/sync/handshake` | create the chain and register a device |
| POST | `/sync/push` | store one encrypted snapshot |
| GET | `/sync/pull?chain=&since=&deviceId=` | read other devices' snapshots |
| GET | `/sync/status?chain=&deviceId=` | head, version, roster |
| GET | `/api/health` | liveness and enabled capabilities |

Each route has a per-client budget in D1 (per IP, per minute: health 120,
handshake 30, push 240, pull 600, status 600). Over budget returns `429` with
`Retry-After` and rate-limit headers.

The relay sends `Access-Control-Allow-Origin: *`; the browser client can call
it from another origin. The write secret travels in the handshake and push
body and in the `X-Gistry-Write-Secret` header for the roster.

## Live check

The repository ships a two-device wire test with no dependencies. It runs
against the deployed relay by default and creates a throwaway `live-test-*`
chain:

```bash
npm run sync:live
```

The token, passphrase, and write secret are generated in memory and are never
printed. Expect `25 checks passed, 0 failed`.
