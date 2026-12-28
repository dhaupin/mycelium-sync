---
permalink: security/
layout: default
title: What the relay sees
description: The relay stores ciphertext and metadata, never a passphrase, a key, or a plaintext.
---

# What the relay sees

The relay is blind to content, not to metadata.

## Stored

- AES-GCM ciphertext for each snapshot, with a sequence number.
- Chain id, device id, device name, last seen, and source IP.
- Rate-limit buckets and, when enabled, push subscriptions.
- Operational D1 logs.

## Never received

- The colony passphrase or the key derived from it.
- A plaintext payload.
- A signing seed. Ed25519 signatures are verified on the device.

## Membership

The write secret is the capability to append. A device without it can pull
ciphertext but cannot push. Treat the pairing token as a membership credential
and create a new chain when a member leaves.

## Receipts and claims

Each receipt is signed over its content hash. `forage publish
--require-signature` refuses an unsigned haul. Claims are leases: a live claim
is skipped, and an expired claim can be taken.

## Symbiont chains

Use a separate compute chain for `mycelium forage symbiont`, with its own
token, passphrase, device identity, and signing key. The relay cannot enforce
that separation; it is a client-side least-privilege rule. The relay stores
the same opaque snapshots for a compute chain that it stores for any other
chain, and it neither verifies a receipt nor schedules work.

## Rate limits

Every Functions route has a per-client budget in D1, keyed by route and a
32-hex prefix of `SHA-256(CF-Connecting-IP)`: `/api/health` 120/min,
`/sync/handshake` 30/min, `/sync/push` 240/min, `/sync/pull` and
`/sync/status` 600/min each, per IP. A refused request gets `429` with
`Retry-After`. The vendored guards add per-chain and per-device budgets and a
shared per-IP flood bucket; those buckets keep the address itself. See
`DEPLOY.md` for the full table.

## Retention

The relay does not delete a real chain. Maintenance prunes old snapshots per
chain, expired rate-limit buckets, and stale devices, and removes
`live-test-*` chains after the test window.
