#!/usr/bin/env node
// Self-check for the relay's per-client, per-route limits.
//
// The limits live in `functions/_relay/route-limit.ts` and wrap the vendored
// handlers from `functions/_middleware.ts`. This script imports the bundle
// `npm run relay:functions` just built (wrangler pages functions build) and
// drives its fetch handler with a real in-memory SQLite database created from
// `schema.sql` behind a small D1 adapter. That exercises three things at once
// against the real schema: the @creadev.org/security D1 store's upsert (which
// writes `reset_at`), the vendored guards' own statements on the same
// `rate_limits` table, and the middleware's per-route decisions.
//
// Needs Node 22.13+ for `node:sqlite` (same floor as relay:migrate:check).
// Wired into `npm run relay:check` as `npm run relay:limits:check`.

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const WORKER = join(ROOT, '.wrangler', 'functions', 'index.js')

// Must match functions/_relay/route-limit.ts.
const LIMITS = { health: 120, handshake: 30, push: 240, pull: 600, status: 600 }

const CHAIN = 'check-chain-0001'
const SECRET = 's'.repeat(43)

let failed = 0
function expect(label, ok, detail = '') {
  if (ok) {
    console.log(`  ✓ ${label}`)
    return
  }
  failed += 1
  console.error(`  ✗ ${label}${detail ? ` — ${detail}` : ''}`)
}

/** A D1-shaped adapter over node:sqlite's DatabaseSync (synchronous core). */
function d1(sqlite) {
  return {
    prepare(sql) {
      let values = []
      const statement = {
        bind(...next) {
          values = next
          return statement
        },
        async first(column) {
          const row = sqlite.prepare(sql).get(...values)
          if (row === undefined) return null
          const plain = { ...row }
          return column === undefined ? plain : plain[column] ?? null
        },
        async all() {
          return { results: sqlite.prepare(sql).all(...values).map((row) => ({ ...row })) }
        },
        async run() {
          const info = sqlite.prepare(sql).run(...values)
          const changes = Number(info.changes ?? 0)
          return { success: true, changes, meta: { changes } }
        },
      }
      return statement
    },
  }
}

function freshDatabase(DatabaseSync) {
  const sqlite = new DatabaseSync(':memory:')
  sqlite.exec(readFileSync(join(ROOT, 'schema.sql'), 'utf8'))
  return sqlite
}

const pad = (n) => String(n).padStart(3, '0')

async function main() {
  let DatabaseSync
  try {
    ;({ DatabaseSync } = await import('node:sqlite'))
  } catch {
    console.error('  check-route-limits needs node:sqlite: use Node 22.13+, bun, or node --experimental-sqlite on 22.5-22.12.')
    process.exit(1)
  }
  if (!existsSync(WORKER)) {
    console.error('  .wrangler/functions/index.js is missing — run `npm run relay:functions` first.')
    process.exit(1)
  }

  const sqlite = freshDatabase(DatabaseSync)
  const binding = d1(sqlite)
  const mod = await import(pathToFileURL(WORKER).href + `?v=${Date.now()}`)
  const worker = mod.default
  if (!worker || typeof worker.fetch !== 'function') {
    console.error('  the built worker has no default fetch handler.')
    process.exit(1)
  }

  async function call(path, { method = 'GET', ip, body, headers = {}, env } = {}) {
    const merged = { ...headers }
    if (ip) merged['CF-Connecting-IP'] = ip
    let payload
    if (body !== undefined) {
      merged['content-type'] = 'application/json'
      payload = JSON.stringify(body)
    }
    const request = new Request(`https://mycelium-sync.test${path}`, { method, headers: merged, body: payload })
    // Pages supplies env.ASSETS at the edge; routes with no handler fall back to it.
    const assets = { fetch: async () => new Response('Not found', { status: 404 }) }
    const response = await worker.fetch(
      request,
      { ASSETS: assets, ...(env ?? { GISTRY_DB: binding }) },
      { waitUntil() {}, passThroughOnException() {} },
    )
    const text = await response.text()
    let json = null
    try {
      json = text ? JSON.parse(text) : null
    } catch {
      json = null
    }
    return { response, status: response.status, json, text }
  }

  console.log('\n  Per-client, per-route limits (built worker + SQLite schema):')

  // --- Schema carries the 0014 column the D1 store writes --------------------
  const columns = sqlite.prepare('PRAGMA table_info(rate_limits)').all().map((row) => row.name)
  expect('schema.sql rate_limits has the reset_at column from migration 0014', columns.includes('reset_at'))
  expect(
    'schema.sql rate_limits keeps the vendored columns',
    ['key', 'window_start', 'count'].every((name) => columns.includes(name)),
  )

  // --- No client header: no bucket, handler answers -------------------------
  const anon = await call('/api/health')
  expect('GET /api/health without CF-Connecting-IP answers 200', anon.status === 200 && anon.json?.ok === true)
  expect('no route bucket is charged when the IP is absent', sqlite.prepare("SELECT COUNT(*) AS n FROM rate_limits WHERE key LIKE 'route-%'").get().n === 0)

  // --- OPTIONS preflight is never counted -----------------------------------
  const preflight = await call('/sync/push', { method: 'OPTIONS', ip: '203.0.113.12' })
  expect('OPTIONS /sync/push answers 204', preflight.status === 204)
  const preflightHealth = await call('/api/health', { method: 'OPTIONS', ip: '203.0.113.12' })
  expect('OPTIONS /api/health answers 204', preflightHealth.status === 204)
  expect('preflight creates no route bucket', sqlite.prepare("SELECT COUNT(*) AS n FROM rate_limits WHERE key LIKE 'route-%'").get().n === 0)

  // --- /api/health: per-client budget and response shape ---------------------
  const IP_HEALTH = '203.0.113.10'
  const IP_HEALTH_OTHER = '203.0.113.11'
  let healthOk = 0
  for (let i = 0; i < LIMITS.health; i += 1) {
    const res = await call('/api/health', { ip: IP_HEALTH })
    if (res.status === 200 && res.json?.ok === true) healthOk += 1
  }
  expect(`${LIMITS.health} health requests from one client are allowed`, healthOk === LIMITS.health, `${healthOk} passed`)
  const deniedHealth = await call('/api/health', { ip: IP_HEALTH })
  expect('the next health request is refused with 429', deniedHealth.status === 429, `status ${deniedHealth.status}`)
  expect(
    'the 429 is JSON shaped like the vendored throttle',
    deniedHealth.json?.error?.includes('/api/health') && Number(deniedHealth.json?.retryAfterMs) >= 1000,
    deniedHealth.text.slice(0, 120),
  )
  const headers = deniedHealth.response.headers
  expect(
    'the 429 carries Retry-After and rate-limit headers',
    /^\d+$/.test(headers.get('retry-after') ?? '') &&
      Number(headers.get('retry-after')) >= 1 &&
      headers.get('x-ratelimit-limit') === String(LIMITS.health) &&
      headers.get('x-ratelimit-remaining') === '0',
  )
  expect(
    'the 429 keeps CORS, no-store and exposes Retry-After',
    headers.get('access-control-allow-origin') === '*' &&
      headers.get('cache-control') === 'no-store' &&
      (headers.get('access-control-expose-headers') ?? '').includes('Retry-After'),
  )
  const otherHealth = await call('/api/health', { ip: IP_HEALTH_OTHER })
  expect('a different client still gets 200 in the same window', otherHealth.status === 200)

  const healthRows = sqlite.prepare("SELECT key, reset_at, window_start, count FROM rate_limits WHERE key LIKE 'route-health:%'").all()
  expect('each client has one route-health row', healthRows.length === 2, `${healthRows.length} rows`)
  expect(
    'route keys are the bucket plus 32 hex chars, never the IP',
    healthRows.every((row) => /^route-health:[0-9a-f]{32}$/.test(row.key)) &&
      healthRows.every((row) => !row.key.includes(IP_HEALTH) && !row.key.includes(IP_HEALTH_OTHER)),
  )
  expect('the D1 store wrote reset_at on its own rows', healthRows.every((row) => Number(row.reset_at) > 0))

  // --- A new window resets the count ----------------------------------------
  sqlite.prepare("UPDATE rate_limits SET window_start = window_start - 60000, reset_at = reset_at - 60000, count = 120 WHERE key LIKE 'route-health:%'").run()
  const rolled = await call('/api/health', { ip: IP_HEALTH })
  expect('a request in the next window is allowed again', rolled.status === 200, `status ${rolled.status}`)
  const current = sqlite
    .prepare("SELECT count FROM rate_limits WHERE key LIKE 'route-health:%' AND window_start > ?")
    .get(Date.now() - 60_000)
  expect('the new window starts at count 1', Number(current?.count) === 1, `count ${current?.count}`)

  // --- /sync/handshake: rotating device ids cannot walk around the IP budget -
  const IP_HANDSHAKE = '198.51.100.20'
  let handshakeOk = 0
  for (let i = 0; i < LIMITS.handshake; i += 1) {
    const res = await call('/sync/handshake', {
      method: 'POST',
      ip: IP_HANDSHAKE,
      body: { chainId: CHAIN, deviceId: `hs-dev-${pad(i)}`, deviceName: 'check', writeSecret: SECRET },
    })
    if (res.status === 200 && res.json?.writeAuth === true) handshakeOk += 1
  }
  expect(
    `${LIMITS.handshake} handshakes with rotating device ids are allowed`,
    handshakeOk === LIMITS.handshake,
    `${handshakeOk} passed`,
  )
  const deniedHandshake = await call('/sync/handshake', {
    method: 'POST',
    ip: IP_HANDSHAKE,
    body: { chainId: CHAIN, deviceId: 'hs-dev-999', deviceName: 'check', writeSecret: SECRET },
  })
  expect('the next handshake is refused with 429 naming the route', deniedHandshake.status === 429 && /sync handshake/.test(deniedHandshake.json?.error ?? ''), `status ${deniedHandshake.status}`)
  expect('the handshake 429 reports its own limit', deniedHandshake.response.headers.get('x-ratelimit-limit') === String(LIMITS.handshake))

  // Per-route: the same client can still read status after the handshake cap.
  const statusAfterHandshake = await call(`/sync/status?chain=${CHAIN}&deviceId=probe-000`, {
    ip: IP_HANDSHAKE,
    headers: { 'x-gistry-write-secret': SECRET },
  })
  expect('the same client still gets 200 on /sync/status', statusAfterHandshake.status === 200, `status ${statusAfterHandshake.status}`)

  // --- Wrong method uses the "other" bucket, not the route's budget ---------
  const wrongMethod = await call('/sync/handshake', { method: 'GET', ip: IP_HANDSHAKE })
  expect('GET /sync/handshake is not counted against the handshake bucket', wrongMethod.status !== 429, `status ${wrongMethod.status}`)
  expect(
    'wrong-method requests land in route-other',
    sqlite.prepare("SELECT COUNT(*) AS n FROM rate_limits WHERE key LIKE 'route-other:%'").get().n === 1,
  )

  // --- /sync/status: per-client budget (rotating ids avoid vendored buckets) -
  const IP_STATUS = '198.51.100.21'
  let statusOk = 0
  for (let i = 0; i < LIMITS.status; i += 1) {
    const res = await call(`/sync/status?chain=${CHAIN}&deviceId=st-dev-${pad(i)}`, {
      ip: IP_STATUS,
      headers: { 'x-gistry-write-secret': SECRET },
    })
    if (res.status === 200) statusOk += 1
  }
  expect(`${LIMITS.status} status requests from one client are allowed`, statusOk === LIMITS.status, `${statusOk} passed`)
  const deniedStatus = await call(`/sync/status?chain=${CHAIN}&deviceId=st-dev-999`, {
    ip: IP_STATUS,
    headers: { 'x-gistry-write-secret': SECRET },
  })
  expect(
    'the next status request is refused with 429 naming the route',
    deniedStatus.status === 429 && /sync status/.test(deniedStatus.json?.error ?? '') && deniedStatus.response.headers.get('x-ratelimit-limit') === String(LIMITS.status),
    `status ${deniedStatus.status}`,
  )

  // --- /sync/pull: per-client budget ----------------------------------------
  const IP_PULL = '198.51.100.22'
  let pullOk = 0
  for (let i = 0; i < LIMITS.pull; i += 1) {
    const res = await call(`/sync/pull?chain=${CHAIN}&since=0&deviceId=pl-dev-${pad(i)}`, { ip: IP_PULL })
    if (res.status === 200 && Array.isArray(res.json?.blobs)) pullOk += 1
  }
  expect(`${LIMITS.pull} pull requests from one client are allowed`, pullOk === LIMITS.pull, `${pullOk} passed`)
  const deniedPull = await call(`/sync/pull?chain=${CHAIN}&since=0&deviceId=pl-dev-999`, { ip: IP_PULL })
  expect(
    'the next pull request is refused with 429 naming the route',
    deniedPull.status === 429 && /sync pull/.test(deniedPull.json?.error ?? '') && deniedPull.response.headers.get('x-ratelimit-limit') === String(LIMITS.pull),
    `status ${deniedPull.status}`,
  )

  // --- /sync/push: per-client budget ----------------------------------------
  const IP_PUSH = '198.51.100.23'
  let pushOk = 0
  let lastSeq = 0
  for (let i = 0; i < LIMITS.push; i += 1) {
    const res = await call('/sync/push', {
      method: 'POST',
      ip: IP_PUSH,
      body: { chainId: CHAIN, deviceId: `pu-dev-${pad(i)}`, data: 'aXY=.aXY=', writeSecret: SECRET },
    })
    if (res.status === 200 && Number.isInteger(res.json?.seq)) {
      pushOk += 1
      lastSeq = res.json.seq
    }
  }
  expect(`${LIMITS.push} push requests from one client are allowed`, pushOk === LIMITS.push && lastSeq === LIMITS.push, `${pushOk} passed, last seq ${lastSeq}`)
  const deniedPush = await call('/sync/push', {
    method: 'POST',
    ip: IP_PUSH,
    body: { chainId: CHAIN, deviceId: 'pu-dev-999', data: 'aXY=.aXY=', writeSecret: SECRET },
  })
  expect(
    'the next push request is refused with 429 naming the route',
    deniedPush.status === 429 && /sync push/.test(deniedPush.json?.error ?? '') && deniedPush.response.headers.get('x-ratelimit-limit') === String(LIMITS.push),
    `status ${deniedPush.status}`,
  )

  // --- Both counting systems coexist on the shared rate_limits table ---------
  const routeRows = sqlite.prepare("SELECT key, reset_at FROM rate_limits WHERE key LIKE 'route-%'").all()
  expect(
    'one row per (route, client): health x2, handshake, status x2, pull, push, other',
    routeRows.length === 8,
    `${routeRows.length} rows: ${routeRows.map((row) => row.key.split(':')[0]).sort().join(', ')}`,
  )
  expect(
    'all route rows have the package bucket prefix + a 32-hex key',
    routeRows.every((row) => /^route-(health|handshake|status|pull|push|other):[0-9a-f]{32}$/.test(row.key)),
  )
  const vendoredRows = sqlite
    .prepare("SELECT COUNT(*) AS n, SUM(CASE WHEN reset_at = 0 THEN 1 ELSE 0 END) AS zero FROM rate_limits WHERE key NOT LIKE 'route-%'")
    .get()
  expect('the vendored guards still wrote their buckets on the altered table', Number(vendoredRows.n) > 0, `${vendoredRows.n} rows`)
  expect('vendored rows keep reset_at = 0, so pruneRateLimits must never run on them', Number(vendoredRows.zero) === Number(vendoredRows.n))
  const stored = sqlite.prepare("SELECT COUNT(*) AS n FROM rate_limits WHERE key LIKE 'route-%' AND key LIKE ?").get(`%${IP_STATUS}%`).n
  expect('no raw client IP appears in a route key', stored === 0)

  // --- Missing binding or a broken store degrades to allow ------------------
  const noBinding = await call('/api/health', { ip: '203.0.113.98', env: {} })
  expect('a missing D1 binding lets the handler answer (503), not a 429', noBinding.status === 503 && noBinding.json?.ok === false, `status ${noBinding.status}`)
  const broken = freshDatabase(DatabaseSync)
  broken.exec('DROP TABLE rate_limits')
  const degraded = await call('/api/health', { ip: '203.0.113.99', env: { GISTRY_DB: d1(broken) } })
  expect('a store error degrades to allow so the relay stays up', degraded.status === 200 && degraded.json?.ok === true, `status ${degraded.status}`)

  console.log('')
  if (failed > 0) {
    console.error(`  ${failed} route-limit check(s) failed.\n`)
    process.exit(1)
  }
  console.log('  Per-client route limits verified against the real schema.\n')
}

main().catch((error) => {
  console.error(`\n  Route-limit check failed: ${error?.stack || error}\n`)
  process.exit(1)
})
