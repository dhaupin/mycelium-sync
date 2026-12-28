#!/usr/bin/env node
// Live two-device sync test — `npm run sync:live [baseUrl]`.
// Runs the real Gistory wire protocol against a relay (default
// https://mycelium-sync.creadev.org). Two devices share one chain token and
// passphrase; they handshake, push encrypted colony snapshots, pull and
// decrypt each other, and check the roster and write-auth guards. Creates a
// throwaway live-test-* chain; secrets stay in memory. No dependencies.
import { createCipheriv, createDecipheriv, createHash, pbkdf2Sync, randomBytes, randomUUID } from 'node:crypto'
import { deflateRawSync, inflateRawSync } from 'node:zlib'

const BASE = (process.argv[2] || process.env.MYCELIUM_SYNC_RELAY || 'https://mycelium-sync.creadev.org').replace(/\/+$/, '')
const TAG_RAW = 1, TAG_DEFLATE = 2, MAX_PLAIN = 64 * 1024 * 1024, PULL_LIMIT = 500
const UA = 'mycelium-sync-live-test/0.1 (+https://github.com/dhaupin/mycelium-sync)'
let passed = 0
const failures = []
const check = (name, ok, detail = '') => {
  if (ok) { passed++; console.log(`  \u2713 ${name}`) }
  else { failures.push(detail ? `${name} — ${detail}` : name); console.log(`  \u2717 ${name}${detail ? ` — ${detail}` : ''}`) }
}
const section = (t) => console.log(`\n${t}`)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const sha256 = (s) => createHash('sha256').update(s, 'utf8').digest('hex')
const keyFor = (pass, chain) => pbkdf2Sync(Buffer.from(pass), Buffer.from(chain), 100_000, 32, 'sha256')
const deviceIdFor = (name) => sha256(name).slice(0, 16)
const readIdFor = (id) => 'read-' + sha256(id).slice(0, 32)
const newSecret = () => randomBytes(32).toString('base64url')

function encrypt(data, key) {
  const body = Buffer.from(JSON.stringify(data))
  const packed = deflateRawSync(body, { level: 9 })
  const plain = packed.length < body.length
    ? Buffer.concat([Buffer.from([TAG_DEFLATE]), packed])
    : Buffer.concat([Buffer.from([TAG_RAW]), body])
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const out = Buffer.concat([cipher.update(plain), cipher.final(), cipher.getAuthTag()])
  return `${iv.toString('base64')}.${out.toString('base64')}`
}

function decrypt(payload, key) {
  const [ivText, dataText] = String(payload || '').split('.')
  if (!ivText || !dataText) throw new Error('malformed ciphertext')
  const raw = Buffer.from(dataText, 'base64')
  if (raw.length <= 16) throw new Error('malformed ciphertext')
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivText, 'base64'))
  decipher.setAuthTag(raw.subarray(raw.length - 16))
  const plain = Buffer.concat([decipher.update(raw.subarray(0, raw.length - 16)), decipher.final()])
  if (!plain.length) throw new Error('empty plaintext')
  const tag = plain[0]
  const body = plain.subarray(1)
  const text = tag === TAG_RAW ? body : tag === TAG_DEFLATE ? inflateRawSync(body, { maxOutputLength: MAX_PLAIN }) : plain
  return JSON.parse(text.toString('utf8'))
}

async function call(method, path, body, headers = {}) {
  const opts = { method, headers: { accept: 'application/json', 'user-agent': UA, ...headers } }
  if (body !== undefined) {
    opts.headers['content-type'] = 'application/json'
    opts.body = JSON.stringify(body)
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    let response
    try {
      response = await fetch(BASE + path, opts)
    } catch (error) {
      throw new Error(`${method} ${path} unreachable: ${error.message}`)
    }
    const text = await response.text()
    let json = null
    try { json = text ? JSON.parse(text) : null } catch {}
    if ((response.status === 429 || response.status === 503) && attempt < 2) {
      const after = Number(response.headers.get('retry-after'))
      await sleep(Math.min(Math.max(Number.isFinite(after) ? after * 1000 : 1000, 500), 5000))
      continue
    }
    return { status: response.status, json, text }
  }
  throw new Error(`${method} ${path} failed after retries`)
}

const handshake = (dev, chain, secret) =>
  call('POST', '/sync/handshake', { chainId: chain, deviceId: dev.id, deviceName: dev.name, writeSecret: secret })
const push = (dev, chain, secret, state) =>
  call('POST', '/sync/push', { chainId: chain, deviceId: dev.id, writeSecret: secret, data: encrypt(state, dev.key) })
const status = (dev, chain, secret) =>
  call('GET', `/sync/status?${new URLSearchParams({ chain, deviceId: dev.id })}`, undefined,
    secret ? { 'x-gistry-write-secret': secret } : {})

async function pull(dev, chain, { since = 0, includeSelf = false } = {}) {
  const query = new URLSearchParams({ chain, since: String(since), deviceId: includeSelf ? dev.readId : dev.id, limit: String(PULL_LIMIT) })
  const response = await call('GET', `/sync/pull?${query}`)
  if (response.status !== 200 || !response.json) throw new Error(`pull failed: ${response.status}`)
  const records = []
  const failed = []
  let watermark = since
  for (const blob of response.json.blobs || []) {
    const seq = Number(blob.seq)
    try {
      records.push({ seq, deviceId: blob.deviceId, data: decrypt(blob.data, dev.key), raw: blob.data })
      watermark = Math.max(watermark, seq)
    } catch (error) {
      failed.push({ seq, error: error.message })
      return { records, failures: failed, serverSeq: watermark }
    }
  }
  return { records, failures: failed, serverSeq: Math.max(watermark, Number(response.json.serverSeq) || 0) }
}

const colony = () => ({ schema: 'mycelium-colony@1', devices: {}, delegations: {}, forays: {}, claims: {}, receipts: {}, summaries: {} })
const iso = (ms = 0) => new Date(Date.now() + ms).toISOString().replace(/\.\d{3}Z$/, '+00:00')

async function main() {
  const pass = randomBytes(24).toString('base64url')
  const chain = `live-test-${randomUUID()}`
  const secret = newSecret()
  const a = { name: 'device-a', id: deviceIdFor('device-a'), key: keyFor(pass, chain) }
  const b = { name: 'device-b', id: deviceIdFor('device-b'), key: keyFor(pass, chain) }
  a.readId = readIdFor(a.id)
  b.readId = readIdFor(b.id)
  const issued = iso(), expires = iso(15 * 60_000)
  const claimA = { shard: sha256('live-test:shard:a'), foray: 'live-test-foray', device: a.id, issued, expires }
  const claimB = { shard: sha256('live-test:shard:b'), foray: 'live-test-foray', device: b.id, issued, expires }

  console.log('# mycelium-sync live two-device sync test')
  console.log(`relay: ${BASE}\ndate: ${new Date().toISOString()}\nchain: ${chain}`)
  console.log(`device-a: ${a.id}\ndevice-b: ${b.id}`)
  console.log('secrets: generated in memory only (not printed, not written)')

  section('Relay health')
  const health = await call('GET', '/api/health')
  check('GET /api/health answers 200', health.status === 200, `status ${health.status}`)
  check('health reports ok and sync capability', health.json?.ok === true && health.json?.capabilities?.sync === true)
  check('health names the relay service', health.json?.service === 'mycelium-sync-relay')
  check('health reports the D1 check ok', (health.json?.checks || []).some((c) => c.id === 'd1' && c.ok))

  section('Device A creates the chain and pushes a snapshot')
  const joinA = await handshake(a, chain, secret)
  check('A handshake answers 200 with write auth secured', joinA.status === 200 && joinA.json?.writeAuth === true)
  check('A creates the chain at seq 0', Number(joinA.json?.serverSeq) === 0, `seq ${joinA.json?.serverSeq}`)
  check('A is in the roster', (joinA.json?.devices || []).some((d) => d.id === a.id))
  check('A handshake does not echo the write secret', !joinA.text.includes(secret))
  const stateA = colony()
  stateA.devices[a.id] = { id: a.id, name: a.name, lastSeen: issued }
  stateA.claims[claimA.shard] = claimA
  const pushA = await push(a, chain, secret, stateA)
  check('A push answers 200 and allocates seq 1', pushA.status === 200 && Number(pushA.json?.seq) === 1, `status ${pushA.status} seq ${pushA.json?.seq}`)

  section('Device B joins, pulls A, and pushes the merged colony')
  const joinB = await handshake(b, chain, secret)
  check('B handshake answers 200 with write auth secured', joinB.status === 200 && joinB.json?.writeAuth === true)
  check('B sees head 1 and a 2-device roster', Number(joinB.json?.serverSeq) === 1 && (joinB.json?.devices || []).length === 2)
  const pullB = await pull(b, chain)
  check("B pull returns A's one snapshot at seq 1", pullB.records.length === 1 && pullB.records[0]?.seq === 1 && pullB.records[0]?.deviceId === a.id)
  check("B decrypts A's snapshot", pullB.records[0]?.data?.devices?.[a.id]?.name === 'device-a' && pullB.failures.length === 0)
  check('wire blob is opaque ciphertext hiding the plaintext', /^[A-Za-z0-9+/]+=*\.[A-Za-z0-9+/]+=*$/.test(pullB.records[0]?.raw || '') && !(pullB.records[0]?.raw || '').includes('device-a'))
  const merged = colony()
  merged.devices = { ...pullB.records[0].data.devices, [b.id]: { id: b.id, name: b.name, lastSeen: iso() } }
  merged.claims = { ...pullB.records[0].data.claims, [claimB.shard]: claimB }
  merged.receipts = {
    [sha256('live-test:receipt:a')]: { device: a.id, shard: claimA.shard, foray: 'live-test-foray' },
    [sha256('live-test:receipt:b')]: { device: b.id, shard: claimB.shard, foray: 'live-test-foray' },
  }
  const pushB = await push(b, chain, secret, merged)
  check('B push answers 200 and allocates seq 2', pushB.status === 200 && Number(pushB.json?.seq) === 2, `status ${pushB.status} seq ${pushB.json?.seq}`)

  section('Device A pulls the merged colony')
  const pullA = await pull(a, chain)
  check("A pull returns only B's snapshot (own blob filtered)", pullA.records.length === 1 && pullA.records[0]?.seq === 2 && pullA.records[0]?.deviceId === b.id)
  const seen = pullA.records[0]?.data || {}
  check('A decrypts both devices, claims, and receipts', Object.keys(seen.devices || {}).length === 2 && Object.keys(seen.claims || {}).length === 2 && Object.keys(seen.receipts || {}).length === 2 && pullA.failures.length === 0)
  const pullAll = await pull(a, chain, { includeSelf: true })
  check('A own-read sees seq 1 and 2', pullAll.records.map((r) => r.seq).join(',') === '1,2', `seqs ${pullAll.records.map((r) => r.seq).join(',')}`)

  section('Status and guards')
  const statusA = await status(a, chain, secret)
  check('status answers 200 with head 2 and 2 devices', statusA.status === 200 && Number(statusA.json?.serverSeq) === 2 && (statusA.json?.devices || []).length === 2)
  const statusB = await status(b, chain, secret)
  check('B sees the same head and roster', Number(statusB.json?.serverSeq) === 2 && (statusB.json?.devices || []).length === 2)
  const anon = await status(a, chain, null)
  check('status without the secret hides the roster and keeps the head', anon.status === 200 && (anon.json?.devices || []).length === 0 && Number(anon.json?.serverSeq) === 2)
  const badPush = await push(a, chain, newSecret(), stateA)
  check('push with a wrong write secret is refused (403)', badPush.status === 403, `status ${badPush.status}`)
  const badJoin = await handshake({ name: 'intruder', id: deviceIdFor('intruder') }, chain, newSecret())
  check('handshake with a wrong write secret cannot join the roster', (badJoin.json?.devices || []).length === 0)
  const missing = await call('GET', '/sync/pull?chain=live-test-does-not-exist&deviceId=' + a.id)
  check('pull on an unknown chain answers 404', missing.status === 404, `status ${missing.status}`)
  let authFailed = false
  try { decrypt(pullA.records[0]?.raw, keyFor('not-the-passphrase', chain)) } catch { authFailed = true }
  check('ciphertext fails authentication under the wrong passphrase', authFailed)

  section('Summary')
  console.log(`  ${passed} checks passed, ${failures.length} failed`)
  console.log(`  chain: ${chain} (live-test-*; db-maintain sweeps it after the grace window)`)
  if (failures.length) {
    for (const failure of failures) console.error(`  FAIL ${failure}`)
    process.exit(1)
  }
}

main().catch((error) => {
  console.error(`live-sync failed: ${error.message}`)
  process.exit(1)
})
