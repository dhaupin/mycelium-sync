---
permalink: /
layout: default
title: mycelium-sync docs
description: A self-hosted Gistory relay for encrypted Mycelium foraging, receipts, and colony state.
---

# mycelium-sync

Mycelium Sync is a blind relay for Mycelium colonies. It stores encrypted
snapshots and sequence numbers; the passphrase and the signing seed never
leave a device.

A colony is a Gistory chain. One device creates the chain, then shares the
`GS1-...` pairing token out of band. Every other device joins with the same
token and passphrase.

## The shape

```text
forager --AES-GCM--> relay --opaque blobs--> forager
   |                    (D1)                   |
   +-- Ed25519 receipt ------------------------+
```

The relay never decrypts a payload. It assigns sequence numbers, enforces a
write secret, rate limits requests, and keeps the chain's device roster.

## Read next

- [Connect a forager]({{ '/relay/' | relative_url }}) for the commands.
- [Run your own relay]({{ '/self-host/' | relative_url }}) for a private
  deployment under your own Cloudflare account and domain.
- [Run a symbiont compute chain]({{ '/symbiont/' | relative_url }}) for opt-in
  idle-cycle foraging on a separate chain.
- [What the relay sees]({{ '/security/' | relative_url }}) for the trust surface.
- The repository's `DEPLOY.md` for the Cloudflare runbook.
