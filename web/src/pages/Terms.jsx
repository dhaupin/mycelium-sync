import usePageMeta from '../hooks/usePageMeta.js'
import site, { routeMeta } from '../site.js'

export default function Terms() {
  const meta = routeMeta('/terms')
  usePageMeta({ siteUrl: site.url, path: '/terms', title: meta.title, description: meta.description })
  return (
    <section className="section">
      <div className="wrap">
        <h1>Terms</h1>
        <p className="lede">The relay is provided as-is, without a warranty.</p>
        <p>
          You may use the relay for lawful data you have the right to store.
          Do not use it to distribute malware, attack another service, or
          store content that violates applicable law. The operators may rate
          limit or refuse traffic that threatens the service.
        </p>
        <p>
          The relay stores encrypted snapshots and cannot recover a lost
          passphrase. Keep an independent copy of anything you cannot afford to
          lose.
        </p>
      </div>
    </section>
  )
}
