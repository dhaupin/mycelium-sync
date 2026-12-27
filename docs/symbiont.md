---
permalink: symbiont/
layout: default
title: Run a symbiont compute chain
description: Use a separate colony chain for opt-in idle-cycle foraging; the relay stays blind and never schedules work.
---

# Run a symbiont compute chain

A symbiont is a Mycelium client that lends a bounded sliver of idle cycles to a
pinned public foray. The relay's role is deliberately small: it carries the
encrypted compute-chain state and never sees a lane's plaintext or a user's
collection.

Use a **separate chain** from the user's primary data chain. The compute chain
gets its own pairing token, passphrase, device identity, and signing key. The
relay cannot enforce that separation for you; it is a client-side least-privilege
rule.

## Create the compute chain

```bash
python -c "from mycelium.gistory import new_chain_id, new_write_secret, pairing_token; print(pairing_token(new_chain_id(), new_write_secret()))"
```

Store the `GS1-...` token and a distinct passphrase in the operator's secret
manager. Do not reuse the primary colony token or passphrase.

## Run the symbiont

```bash
export MYCELIUM_SYMBIONT_TOKEN='GS1-...'
export MYCELIUM_SYMBIONT_PASSPHRASE='...'
export MYCELIUM_SYMBIONT_KEY='...'          # only when signing
export MYCELIUM_FORAGE_RELAY='https://mycelium-sync.creadev.org'

mycelium forage symbiont foray.json \
  --out ./symbiont-haul \
  --share 5 --max-minutes 30 \
  --sign --require-signature
```

The client claims one free shard, runs the pinned LaneSpec, verifies the
receipt, and publishes the merged compute-chain snapshot. `--no-publish` keeps
the haul local; `--once` is a one-unit smoke test.

The defaults are intentionally small: 5 percent of idle time, 30 active
minutes, idle gating on, and no automatic start. A UI may expose the same
knobs, but the client's consent contract remains authoritative.

## Pools are not colonies

Official pools are Mycelium-side work selections. The relay has no pool
object, membership list, allocation, or pool credential. `mycelium forage
pools` reads the shipped catalog; `--pool '*'` combines it. A symbiont can run
that work locally with no relay at all, or publish the receipts to its own
colony chain. A colony is a Gistory chain; a pool is only a way to choose work
for one.

This keeps the relay boundary small: it never schedules a job, never knows a
pool exists, and never sees a plaintext receipt.

## What the relay sees

The relay stores:

- encrypted colony snapshots and sequence numbers;
- chain id, device id, device name, sizes, timestamps, and source IP;
- rate-limit state and operational logs.

It never receives the passphrase, the derived key, a signing seed, a plaintext
receipt, a lane specification in plaintext, or a user's vector collection. A
receipt is encrypted inside the same chain snapshot as the rest of the colony
state.

The relay does not verify receipts and does not schedule work. A maintainer or
peer verifier recomputes frontier-changing receipts on a device; that is a
Mycelium-side rule, not a relay promise.

## Limits

The compute chain is still a full-state Gistory chain. Each publish carries the
merged colony snapshot, so large receipt sets, many forays, and many devices
cost payload bytes and pull work. Use one chain per foray when the set grows,
and keep the receipt set per chain bounded. The relay's payload cap is not a
retention policy.

`forage symbiont --share` is a duty cycle of idle time, not a promise about
energy or wall-clock cost. The operator is responsible for the host's thermal,
battery, and metering limits.

Read the client contract in the Mycelium docs:
[symbiont mode](https://docs.creadev.org/mycelium/symbiont).

## Local end-to-end check

The relay code is the same locally and in production. To exercise a compute
chain without a deploy:

```sh
npm run build
npm run relay:migrate:local
npx wrangler pages dev web/dist --port 8790
```

Then run the Mycelium client with a separate chain, a fixed foray, and
`--once --always --sign`, pointing `--relay` at `http://127.0.0.1:8790`.
`mycelium forage status` against the same chain should report one receipt and a
roster containing the symbiont device; `mycelium forage verify <out>
--require-signature` should pass. The relay never sees the passphrase or the
plaintext receipt, only the ciphertext blob it stores for any other chain.

