// Per-client, per-route rate limits for the relay's Functions routes.
//
// Added for mycelium-sync; NOT vendored from Gistory. The vendored guards in
// _shared/guards.ts already throttle /sync/* by chain and device and keep one
// per-IP flood bucket shared by every sync route (1200/min). This module adds
// an outer budget per route per connecting IP, checked before any handler
// runs, so one route cannot spend the whole shared flood budget and
// /api/health (which has no vendored guard) is covered too.
//
// Counting uses @creadev.org/security: `createRateLimiter` owns the fixed
// window and the Retry-After value, and its D1 store (`rate-limit-d1`) does
// the atomic upsert. The store writes `rate_limits.reset_at`, added by
// migration 0014. Keys are `route-<name>:<32 hex>` where the hex is the start
// of SHA-256(CF-Connecting-IP): the raw address is never written to the
// limiter table, and no key collides with the vendored scopes.
//
// The window starts are aligned on Date.now() by the limiter, like the D1
// store expects. Cleanup stays with the existing sweeps: the vendored guards
// prune by window_start every 256 admissions and scripts/db-maintain.mjs prunes
// by window_start daily. `pruneRateLimits()` from the package is NOT called
// because vendored rows carry reset_at = 0 and it would delete active buckets.

import { createRateLimiter } from '@creadev.org/security/rate-limit'
import { createD1RateLimitStore } from '@creadev.org/security/rate-limit-d1'
import { CORS_HEADERS, clientIp, databaseFromEnv } from '../_shared/sync'

export interface RouteLimitPolicy {
  /** Bucket id; the D1 key prefix. Kept distinct from the vendored scopes. */
  id: string
  /** Requests allowed per window per client. */
  limit: number
  /** Window length in ms. */
  windowMs: number
  /** Label used in the 429 message. */
  label: string
}

const MINUTE_MS = 60_000

/**
 * Per-route budgets, per client IP.
 *
 * Sized above a busy honest client and below the shared 1200/min flood bucket:
 *   - health: monitoring and probes only; a flood here costs D1 reads.
 *   - handshake: the vendored bucket is 20/min per device id + IP; rotating ids
 *     used to reach the 1200/min flood bucket, so this caps the route at 30.
 *   - push: the real client debounces to ~40/min per device; 240 leaves room
 *     for several devices behind one NAT while bounding payload writes.
 *   - pull / status: a paged pull is up to 20 requests; 600 covers a few
 *     devices syncing behind one address.
 *   - other: wrong methods and unknown paths under /sync/* and /api/*.
 */
export const ROUTE_LIMITS = {
  health: { id: 'route-health', limit: 120, windowMs: MINUTE_MS, label: '/api/health' },
  handshake: { id: 'route-handshake', limit: 30, windowMs: MINUTE_MS, label: 'sync handshake' },
  push: { id: 'route-push', limit: 240, windowMs: MINUTE_MS, label: 'sync push' },
  pull: { id: 'route-pull', limit: 600, windowMs: MINUTE_MS, label: 'sync pull' },
  status: { id: 'route-status', limit: 600, windowMs: MINUTE_MS, label: 'sync status' },
  other: { id: 'route-other', limit: 120, windowMs: MINUTE_MS, label: 'relay' },
} as const satisfies Record<string, RouteLimitPolicy>

/** Pick the bucket for a request. Unknown method/path pairs share `other`. */
export function routeLimitFor(method: string, pathname: string): RouteLimitPolicy {
  const verb = method.toUpperCase()
  if (verb === 'GET' && pathname === '/api/health') return ROUTE_LIMITS.health
  if (verb === 'POST' && pathname === '/sync/handshake') return ROUTE_LIMITS.handshake
  if (verb === 'POST' && pathname === '/sync/push') return ROUTE_LIMITS.push
  if (verb === 'GET' && pathname === '/sync/pull') return ROUTE_LIMITS.pull
  if (verb === 'GET' && pathname === '/sync/status') return ROUTE_LIMITS.status
  return ROUTE_LIMITS.other
}

/** First 32 hex characters of SHA-256(ip): a stable client key without the IP. */
async function clientKey(ip: string): Promise<string> {
  const bytes = new TextEncoder().encode(ip)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
  return hex.slice(0, 32)
}

/** 429 for a spent per-route budget, shaped like the vendored throttledResponse. */
export function limitedResponse(policy: RouteLimitPolicy, retryAfterSeconds: number): Response {
  const retryAfter = Math.max(1, Math.ceil(retryAfterSeconds))
  return new Response(
    JSON.stringify({
      error: `Too many ${policy.label} requests from this client — slow down and try again shortly.`,
      retryAfterMs: retryAfter * 1000,
    }),
    {
      status: 429,
      headers: {
        'Content-Type': 'application/json',
        ...CORS_HEADERS,
        // A browser client can only read Retry-After when it is exposed.
        'Access-Control-Expose-Headers': 'Retry-After, X-RateLimit-Limit, X-RateLimit-Remaining',
        'Retry-After': String(retryAfter),
        'X-RateLimit-Limit': String(policy.limit),
        'X-RateLimit-Remaining': '0',
      },
    },
  )
}

/**
 * Charge one request to its per-route, per-client bucket.
 *
 * Returns a 429 response when the budget is spent, or null when the request
 * may proceed. Degrades to allow on a missing binding or a store error — the
 * same rule the vendored guards follow; a limit that throws must not take the
 * relay down. With no CF-Connecting-IP header (tests, local dev) there is no
 * client id, so no bucket is charged; Cloudflare sets that header in
 * production and strips any caller-supplied value.
 */
export async function enforceRouteLimit(context: {
  request: Request
  env?: unknown
}): Promise<Response | null> {
  const db = databaseFromEnv(context.env)
  if (!db) return null
  const ip = clientIp(context.request)
  if (!ip) return null

  const url = new URL(context.request.url)
  const policy = routeLimitFor(context.request.method, url.pathname)
  try {
    const key = await clientKey(ip)
    const limiter = createRateLimiter({
      maxRequests: policy.limit,
      windowMs: policy.windowMs,
      store: createD1RateLimitStore(db),
    })
    const verdict = await limiter.check(key, policy.id)
    if (verdict.allowed) return null
    return limitedResponse(policy, verdict.retryAfter ?? 1)
  } catch {
    // D1 unavailable or the table is missing: let the handler answer. Its own
    // work will hit the same wall, where the vendored breaker handles it.
    return null
  }
}
