/**
 * pages/Home.jsx - the mycelium-sync landing.
 */
import usePageMeta from '../hooks/usePageMeta.js'
import site, { routeMeta } from '../site.js'

export default function Home() {
  const meta = routeMeta('/')
  usePageMeta({ siteUrl: site.url, path: '/', title: meta.title, description: meta.description })
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <p className="eyebrow">{site.name}</p>
          <h1>A blind relay for Mycelium colonies.</h1>
          <p className="lede">
            Foragers share encrypted receipts, claims, and colony state through
            one small endpoint. The relay stores ciphertext and sequence
            numbers; the passphrase never leaves your devices.
          </p>
          <div className="cta-row">
            <a className="btn btn-primary" href="/relay">Connect a forager</a>
            <a className="btn btn-ghost" href={`${site.docs.url}/`}>Read the docs</a>
          </div>
          <pre className="code"><span className="cm"># point a forager at this relay</span>{'\n'}
            <span className="k">export</span> MYCELIUM_FORAGE_TOKEN=<span className="s">'GS1-...'</span>{'\n'}
            <span className="k">export</span> MYCELIUM_FORAGE_PASSPHRASE=<span className="s">'...'</span>{'\n'}
            mycelium forage join --relay <span className="s">https://mycelium-sync.creadev.org</span>{'\n'}
            mycelium forage claim plan.json --count 2{'\n'}
            mycelium forage run plan.json --out ./haul --sign{'\n'}
            mycelium forage publish ./haul --require-signature
          </pre>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="grid">
            <article className="card">
              <h2>Encrypted before it lands</h2>
              <p>
                The payload is AES-GCM ciphertext under a key derived from the
                colony passphrase. The relay stores the bytes and the sequence
                number and cannot read either.
              </p>
            </article>
            <article className="card">
              <h2>Signed receipts</h2>
              <p>
                A forager signs each receipt with Ed25519 and publishes only
                the receipts it can verify. A colony can refuse an unsigned
                haul before it enters the chain.
              </p>
            </article>
            <article className="card">
              <h2>One endpoint, any device</h2>
              <p>
                The same relay serves the Python forager and the browser
                client. Join, claim a shard, run it, and publish without a
                coordinator.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <h2>Self-hosted on purpose</h2>
          <p>
            Mycelium Sync is a Cloudflare Pages project with one D1 database.
            It vendors the Gistory relay at a pinned commit, adds no custom
            crypto, and keeps the protocol at the version the clients speak.
          </p>
          <p>
            <a href="/security">What the relay sees</a> · <a href="/relay">Connect</a> · <a href={site.repo}>Source</a>
          </p>
        </div>
      </section>
    </>
  )
}
