// GET /api/health - public liveness for the mycelium-sync relay.
//
// One schema check against D1. It never reads a chain id, device row, or
// payload, and it names only configuration presence.

import { json, preflight, type D1Database } from '../_shared/sync'

type Env = { GISTRY_DB?: D1Database }
type Check = { id: string; label: string; ok: boolean; detail: string }

export const onRequestOptions = async () => preflight()

export const onRequestGet = async (context: { env?: unknown }): Promise<Response> => {
  const env = (context.env || {}) as Env
  const checks: Check[] = [
    { id: 'relay', label: 'Relay route', ok: true, detail: 'Answered this request' },
  ]

  let d1Ok = false
  let d1Detail = 'GISTRY_DB binding is not configured'
  if (env.GISTRY_DB) {
    try {
      const schema = await env.GISTRY_DB.prepare(
        "SELECT 1 AS ok FROM sqlite_master WHERE type = 'table' AND name = 'chains'",
      ).first()
      d1Ok = Boolean(schema)
      d1Detail = d1Ok ? 'Query completed' : 'chains table not found'
    } catch {
      d1Detail = 'Query failed'
    }
  }
  checks.push({ id: 'd1', label: 'D1 database', ok: d1Ok, detail: d1Detail })

  return json(
    {
      ok: d1Ok,
      service: 'mycelium-sync-relay',
      checkedAt: new Date().toISOString(),
      checks,
      capabilities: {
        sync: d1Ok,
        oneTimeSecrets: false,
        objectStorage: false,
        turnstile: false,
        backgroundWake: false,
      },
    },
    d1Ok ? 200 : 503,
  )
}
