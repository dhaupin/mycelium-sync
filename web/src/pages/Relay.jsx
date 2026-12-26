/**
 * pages/Relay.jsx - connect a forager to this relay.
 */
import usePageMeta from '../hooks/usePageMeta.js'
import site, { routeMeta } from '../site.js'

export default function Relay() {
  const meta = routeMeta('/relay')
  usePageMeta({ siteUrl: site.url, path: '/relay', title: meta.title, description: meta.description })
  return (
    <>
      <section className="section">
        <div className="wrap">
          <p className="eyebrow">relay</p>
          <h1>Connect a forager</h1>
          <p className="lede">
            A colony is a Gistory chain. One device creates the chain and
            shares the pairing token out of band; every other device joins
            with the same passphrase.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <h2>Create the chain</h2>
          <p>
            The token carries a chain id and a write secret. The passphrase is
            separate and never goes in the token or in a file.
          </p>
          <pre className="code">python -c <span className="s">"from mycelium.gistory import new_chain_id, new_write_secret, pairing_token; print(pairing_token(new_chain_id(), new_write_secret()))"</span></pre>
          <p>
            Store the printed <code>GS1-...</code> token and the passphrase in a
            secret manager. Share them only with the devices that should write.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <h2>Join, claim, run, publish</h2>
          <pre className="code"><span className="k">export</span> MYCELIUM_FORAGE_TOKEN=<span className="s">'GS1-...'</span>{'\n'}
            <span className="k">export</span> MYCELIUM_FORAGE_PASSPHRASE=<span className="s">'...'</span>{'\n'}
            mycelium forage join --relay <span className="s">https://mycelium-sync.creadev.org</span>{'\n'}
            mycelium forage claim plan.json --count 2 --expires-minutes 15{'\n'}
            mycelium forage run plan.json --out ./haul --shard <span className="s">&lt;shard&gt;</span> --sign{'\n'}
            mycelium forage publish ./haul --require-signature{'\n'}
            mycelium forage status --relay <span className="s">https://mycelium-sync.creadev.org</span>
          </pre>
          <p>
            <code>claim</code> skips live leases and orders free shards by this
            device's hash priority, so two foragers on the same plan usually
            take different work. A lease expires; a crashed device does not
            hold a shard forever.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <h2>Endpoints</h2>
          <div className="grid">
            <article className="card"><h3>POST /sync/handshake</h3><p>Create the chain on first use and register a device.</p></article>
            <article className="card"><h3>POST /sync/push</h3><p>Store one opaque encrypted snapshot and return its sequence.</p></article>
            <article className="card"><h3>GET /sync/pull</h3><p>Read snapshots from other devices after a watermark.</p></article>
            <article className="card"><h3>GET /sync/status</h3><p>Head, version, and the device roster for a write-secret holder.</p></article>
            <article className="card"><h3>GET /api/health</h3><p>Unauthenticated liveness and the enabled capabilities.</p></article>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <h2>Run your own</h2>
          <p>
            The repo carries the relay code at the Gistory commit it pins, the
            sync-only migrations, and the Cloudflare runbook. The site shell is
            coreforge; the relay is not rewritten.
          </p>
          <p><a className="btn btn-ghost" href={`${site.repo}#readme`}>Read DEPLOY.md</a></p>
        </div>
      </section>
    </>
  )
}
