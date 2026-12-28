# Working in mycelium-sync

A self-hosted Gistory relay for Mycelium colonies. The site shell is coreforge;
the relay is vendored from Gistory at a pinned commit.

## Start here

1. `README.md` for the shape and the connect commands.
2. `DEPLOY.md` for the Cloudflare runbook.
3. `functions/` and `migrations/` are upstream files; read before editing.
4. `site.config.js` is the one identity file for the landing and docs.

## Rules

- Pin the relay by commit. Do not edit a vendored file without recording the
  divergence in `THIRD_PARTY_NOTICES.md` and `DEPLOY.md`.
- No credentials in the repository. D1 ids live in `wrangler.deploy.toml`
  (ignored) or the Pages dashboard. Tokens and passphrases live in the
  operator's secret manager.
- `npm run check` must pass before a commit: coreforge gates plus the relay
  typecheck and functions bundle.
- `npm run relay:migrate:check` must pass when a migration or `schema.sql`
  changes.
- Open pull requests against `main`. `staging` is a fast-forward mirror of
  `main` (`.github/workflows/staging-ff-sync.yml`), not an integration branch:
  a commit merged into `staging` alone sits ahead of `main` and turns that lane
  red until a merge-commit promotion PR from `staging` recovers it.
- A negative result is useful: record what was tried and why it failed.

## Commands

```bash
npm run build                 # coreforge build (web/dist)
npm run check                 # coreforge check + relay:check
npm run doctor                # coreforge truth battery
npm run relay:typecheck       # tsc over functions/
npm run relay:functions       # bundle functions/ the way Pages does
npm run relay:migrate:local   # apply migrations to local D1
npm run relay:dev             # serve web/dist + functions/
npm run relay:maintain:local  # report/prune local D1
```

## Security

The relay is blind to content, not metadata. It stores chain ids, device
names, sizes, timestamps, and IPs. Never log a passphrase, token, or payload.
Report a vulnerability through the repository security policy, not a public
issue with a live credential.
