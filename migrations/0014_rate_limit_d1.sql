-- 0014_rate_limit_d1.sql — column for the Creadev D1 rate-limit store.
--
-- Added for mycelium-sync's per-client, per-route limits
-- (functions/_relay/route-limit.ts, wrapped by functions/_middleware.ts). The
-- relay counts those limits with the D1 store from @creadev.org/security
-- (rate-limit-d1), whose upsert writes a `reset_at` column. The vendored guards
-- (0003_guards.sql) keep their table, their statements (key, window_start,
-- count) and their sweep. Existing rows take the default 0; the store reads
-- only its own `route-*` keys. Both the vendored sweep and
-- scripts/db-maintain.mjs prune by window_start, so the package's
-- pruneRateLimits() is deliberately not called (it would delete the vendored
-- rows whose reset_at is 0).
--
-- Additive only: the vendored columns and index are unchanged.

ALTER TABLE rate_limits ADD COLUMN reset_at INTEGER NOT NULL DEFAULT 0;
