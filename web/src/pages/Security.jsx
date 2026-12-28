import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Seo, Reveal } from '@coreforge/ui'
import { api } from '../lib/api.js'
import { SECURITY_DOCS } from '../content/security.js'

const STATS = [
  { label: 'Route budgets', value: '6' },
  { label: 'Per-client ceiling', value: '600/min' },
  { label: 'Health ceiling', value: '120/min' },
  { label: 'Counted in', value: 'D1' },
]

const LAYERS = [
  {
    title: 'One broad edge rule',
    body:
      'Cloudflare's free plan allows a single zone rate-limit rule. It covers every /sync/ and /api/ path on creadev.org and turns away floods before they reach the worker.',
  },
  {
    title: 'Per-route, per-client budgets',
    body:
      'The relay wraps every handler with its own limit per route and connecting IP, counted in D1 before the handler runs. One busy route cannot spend another route's budget.',
  },
  {
    title: 'Shared flood bucket',
    body:
      'The vendored guards keep their 1,200 request/minute bucket per IP. The per-route budgets sit below it and leave it to catch mixed floods.',
  },
]

const ROUTES = [
  { route: 'GET /api/health', budget: '120 / min' },
  { route: 'POST /sync/handshake', budget: '30 / min' },
  { route: 'POST /sync/push', budget: '240 / min' },
  { route: 'GET /sync/pull', budget: '600 / min' },
  { route: 'GET /sync/status', budget: '600 / min' },
  { route: 'Other methods and paths', budget: '120 / min' },
]

const FILES = [
  {
    title: 'functions/_middleware.ts',
    body: 'Small wrapper that calls the per-route limiter before every /sync/* and /api/* request. Preflight OPTIONS passes through uncounted.',
  },
  {
    title: 'functions/_relay/route-limit.ts',
    body: 'The route table, the hashed client key, and the 429 response. It counts with @creadev.org/security (createRateLimiter + rate-limit-d1).',
  },
  {
    title: 'migrations/0014_rate_limit_d1.sql',
    body: 'Adds reset_at to rate_limits. Vendored rows keep 0 and are still pruned by window_start; no vendored statement changes.',
  },
]

const LIMITS = [
  { label: 'Edge zone rule (all /sync/ and /api/ on creadev.org)', value: 'One broad rule', note: 'Floods stop at Cloudflare before the worker.' },
  { label: 'Per-route budgets in the relay', value: '30 to 600/min per client', note: 'One bucket per route and client IP hash, counted in D1.' },
  { label: 'Shared vendored flood bucket', value: '1,200/min per IP', note: 'Unchanged Gistory guard across all /sync/* routes.' },
  { label: 'Handshake per device', value: '20/min', note: 'Unchanged vendored bucket per device id and IP.' },
  { label: 'Unknown /sync/* paths', value: '90/min per IP', note: 'Unchanged vendored bucket shared with wrong methods.' },
]

const CHECKS = [
  'Rate-limit keys store a truncated SHA-256 of the client IP, never the address itself.',
  'Preflight OPTIONS requests never spend a route budget.',
  'If D1 is missing or errors, the relay lets the request through and the handler reports its own failure.',
  'A refused request returns JSON with retryAfterMs, Retry-After, X-RateLimit-Limit, and X-RateLimit-Remaining headers.',
  'Vendored guards stay untouched and keep counting in the same rate_limits table.',
]

function StatBar({ items }) {
  return (
    <div className="grid-stat-bar">
      {items.map((item) => (
        <div key={item.label} className="stat">
          <span className="stat-value">{item.value}</span>
          <span className="stat-label">{item.label}</span>
        </div>
      ))}
    </div>
  )
}

function CheckList({ items }) {
  return (
    <ul className="check-list">
      {items.map((item) => (
        <li key={item}>
          <span className="check-mark" aria-hidden="true">
            ✓
          </span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  )
}

export default function Security() {
  const [health, setHealth] = useState(null)

  useEffect(() => {
    let active = true
    api
      .health()
      .then((data) => {
        if (active) setHealth(data)
      })
      .catch(() => {
        if (active) setHealth({ ok: false })
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <>
      <Seo title="Security" description="How Gistory protects your data: zero-knowledge encryption, blind relay storage, and transparent release checks." />
      <section className="hero">
        <div className="container">
          <span className="eyebrow">Security</span>
          <h1>Security that holds up to inspection.</h1>
          <p className="lead">
            Your keys stay on your device. The relay sees ciphertext. The code is open for review, and
            the release checks are public.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <StatBar
            items={[
              { label: 'Encryption', value: health?.encryption || 'AES-256-GCM' },
              { label: 'Relay knowledge', value: health?.knowledge || 'Ciphertext only' },
              { label: 'Static scans', value: health ? (health.gates ? 'All passing' : 'See notes') : '…' },
              ...STATS,
            ]}
          />
        </div>
      </section>

      <Reveal className="section">
        <div className="container">
          <h2>Two layers of rate limits</h2>
          <p className="section-lead">
            Cloudflare turns away floods at the edge with one broad zone rule. Inside the relay, each route
            also has its own budget per client, so one endpoint cannot drain another.
          </p>
          <div className="grid grid-3">
            {LAYERS.map((layer) => (
              <article key={layer.title} className="card">
                <h3>{layer.title}</h3>
                <p>{layer.body}</p>
              </article>
            ))}
          </div>
        </div>
      </Reveal>

      <Reveal className="section section-alt">
        <div className="container">
          <h2>Per-route budgets</h2>
          <p className="section-lead">
            Each budget counts requests per connecting IP per minute in D1, before the handler runs.
            The key is a hash of the IP, so the address is never stored.
          </p>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Route</th>
                  <th>Budget per client</th>
                </tr>
              </thead>
              <tbody>
                {ROUTES.map((row) => (
                  <tr key={row.route}>
                    <td>
                      <code>{row.route}</code>
                    </td>
                    <td>{row.budget}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Reveal>

      <Reveal className="section">
        <div className="container">
          <h2>Added for this relay, not vendored</h2>
          <p className="section-lead">
            The Gistory handlers and guards are vendored unchanged. The per-route layer is three small
            files added on top.
          </p>
          <div className="grid grid-3">
            {FILES.map((file) => (
              <article key={file.title} className="card">
                <h3>
                  <code>{file.title}</code>
                </h3>
                <p>{file.body}</p>
              </article>
            ))}
          </div>
        </div>
      </Reveal>

      <Reveal className="section section-alt">
        <div className="container">
          <h2>All limits at a glance</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Layer</th>
                  <th>Limit</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {LIMITS.map((row) => (
                  <tr key={row.label}>
                    <td>{row.label}</td>
                    <td>{row.value}</td>
                    <td>{row.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Reveal>

      <Reveal className="section">
        <div className="container">
          <h2>What the checks cover</h2>
          <CheckList items={CHECKS} />
          <p className="section-lead">
            Read the full model in the <Link to="/docs/security">security documentation</Link>, or see the{' '}
            <Link to="/docs/relay">relay guide</Link> for deployment notes.
          </p>
        </div>
      </Reveal>

      <Reveal className="section section-alt">
        <div className="container">
          <h2>Security docs</h2>
          <div className="grid grid-2">
            {SECURITY_DOCS.map((doc) => (
              <Link key={doc.slug} to={`/docs/security/${doc.slug}`} className="card card-link">
                <h3>{doc.title}</h3>
                <p>{doc.summary}</p>
                <span className="link-arrow">Read</span>
              </Link>
            ))}
          </div>
        </div>
      </Reveal>
    </>
  )
}
