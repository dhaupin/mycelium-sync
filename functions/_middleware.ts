// Root Pages Functions middleware: per-client, per-route rate limits.
//
// Added for mycelium-sync; NOT vendored from Gistory. This wraps every
// Functions route without editing the vendored handlers. `_routes.json`
// includes only `/sync/*` and `/api/*`, so static assets never reach this
// middleware. OPTIONS preflight is passed through uncounted.
//
// The limits and the D1 counting live in `_relay/route-limit.ts`. Migration
// 0014 adds the `reset_at` column the @creadev.org/security D1 store writes.

import { enforceRouteLimit } from './_relay/route-limit'

interface MiddlewareContext {
  request: Request
  env?: unknown
  next: () => Promise<Response>
}

export const onRequest = async (context: MiddlewareContext): Promise<Response> => {
  if (context.request.method !== 'OPTIONS') {
    const blocked = await enforceRouteLimit(context)
    if (blocked) return blocked
  }
  return context.next()
}
