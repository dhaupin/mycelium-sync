import usePageMeta from '../hooks/usePageMeta.js'
import site, { routeMeta } from '../site.js'

export default function Privacy() {
  const meta = routeMeta('/privacy')
  usePageMeta({ siteUrl: site.url, path: '/privacy', title: meta.title, description: meta.description })
  return (
    <section className="section">
      <div className="wrap">
        <h1>Privacy</h1>
        <p className="lede">The relay keeps metadata needed to run the service, and nothing it can read.</p>
        <p>
          Cloudflare processes requests for the relay and keeps operational
          logs. The relay stores chain ids, device ids and names, timestamps,
          payload sizes, source IPs, rate-limit counters, and encrypted
          snapshots. It does not store passphrases, derived keys, plaintext, or
          signing seeds.
        </p>
        <p>
          This site uses no third-party analytics or advertising script. The
          repository and the docs are hosted separately from the relay.
        </p>
      </div>
    </section>
  )
}
