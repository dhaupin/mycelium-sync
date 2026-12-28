/**
 * pages/Security.jsx - the relay's trust surface.
 */
import usePageMeta from '../hooks/usePageMeta.js'
import site, { routeMeta } from '../site.js'

export default function Security() {
  const meta = routeMeta('/security')
  usePageMeta({ siteUrl: site.url, path: '/security', title: meta.title, description: meta.description })
  return (
    <>
      <section className="section">
        <div className="wrap">
          <p className="eyebrow">security</p>
          <h1>What the relay sees</h1>
          <p className="lede">
            The relay is blind to content, not to metadata. That distinction is
            the whole contract.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <h2>It stores</h2>
          <ul>
            <li>Opaque AES-GCM ciphertext for each snapshot, with a sequence number.</li>
            <li>Chain id, device id, device name, last seen, and the source IP.</li>
            <li>Rate-limit buckets, push subscriptions if enabled, and D1 operation logs.</li>
          </ul>
          <h2>It never receives</h2>
          <ul>
            <li>The colony passphrase, the derived key, or any plaintext.</li>
            <li>A signing seed. Ed25519 signatures are verified on the device.</li>
            <li>A credential in a file or URL. Tokens and passphrases stay in environment variables.</li>
          </ul>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <h2>The write secret is membership</h2>
          <p>
            A device that holds the chain's write secret can append snapshots.
            A device without it can still pull ciphertext, but cannot push.
            Treat the pairing token as a membership credential and rotate it by
            creating a new chain when someone leaves.
          </p>
          <h2>Signed receipts, signed claims</h2>
          <p>
            Every receipt carries an Ed25519 signature over its content hash.
            <code>forage publish --require-signature</code> refuses an unsigned
            haul. Claims are leases; a live claim is skipped and an expired one
            can be taken.
          </p>
          <h2>Per-route rate limits</h2>
          <p>
            Every route has a per-client budget in D1 (for example 30 handshakes,
            240 pushes, and 120 health checks per IP per minute). A refusal
            returns 429 with Retry-After. The route buckets key on a truncated
            SHA-256 of the connecting IP; the vendored sync guards also keep
            per-chain and per-device buckets.
          </p>
          <h2>Retention</h2>
          <p>
            The relay never deletes a real chain. Maintenance prunes old
            snapshots per chain, expired rate-limit buckets, and stale devices;
            it removes <code>live-test-*</code> chains after the test window.
            There is no delete endpoint.
          </p>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <h2>Report a problem</h2>
          <p>
            Open a private report through the repository's security policy, or
            open an issue if the report is not sensitive. Do not include a
            passphrase, token, or unredacted chain id.
          </p>
          <p><a href={`${site.repo}/security/policy`}>Security policy</a></p>
        </div>
      </section>
    </>
  )
}
