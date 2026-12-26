/**
 * site.config.js - the one identity file for mycelium-sync.
 *
 * The landing and the docs read this directly. `coreforge sync` derives the
 * non-JS surfaces (web/ssr.config.js, docs/_config.yml, docs/freestruct.config.yml,
 * web/public/site.webmanifest), so the relay and the page cannot disagree
 * about the host.
 */
export default {
  name: 'mycelium-sync',
  wordmark: { accent: 'mycelium', rest: '-sync' },
  badge: 'relay',
  tagline: 'A blind relay for Mycelium colonies.',
  description:
    'A self-hosted Gistory relay for encrypted Mycelium foraging, receipts, and colony data.',
  url: 'https://mycelium-sync.creadev.org',
  docsOnly: false,
  release: { publishers: [], refuseZero: false },
  repo: 'https://github.com/dhaupin/mycelium-sync',
  npm: '',
  author: 'Creadev.org',
  license: 'MIT',
  keywords: 'mycelium, gistory, sync, relay, colony, forage',
  robots: { aeo: { aiBots: 'allow' } },
  maker: { label: 'Creadev.org', url: 'https://github.com/dhaupin' },
  org: { name: 'Creadev.org', url: 'https://github.com/dhaupin' },

  profile: 'landing',
  mount: { path: '/', mode: 'root' },

  docs: {
    enabled: true,
    title: 'mycelium-sync docs',
    url: 'https://docs.creadev.org/mycelium-sync',
    host: 'https://docs.creadev.org',
    baseurl: '/mycelium-sync',
  },

  layout: { kit: 'default' },
  theme: {
    pack: 'default',
    themeKey: 'site-theme',
    schemeKey: 'site-paint-scheme',
    defaultMode: 'dark',
    defaultScheme: 'petrol',
  },

  web: { mode: 'shell' },
  build: { prebuild: [], postbuild: [], check: [], verify: [] },
  performance: { jsKb: 200, cssKb: 30 },

  nav: [
    { label: 'Home', to: '/', end: true, group: 'site' },
    { label: 'Relay', to: '/relay', group: 'site' },
    { label: 'Security', to: '/security', group: 'site' },
    { label: 'Docs', href: 'https://docs.creadev.org/mycelium-sync/', group: 'out' },
    { label: 'GitHub', href: 'https://github.com/dhaupin/mycelium-sync', group: 'out' },
  ],
  footerExtras: [
    { label: 'Security', href: '/security' },
    { label: 'Terms', href: '/terms' },
    { label: 'Privacy', href: '/privacy' },
  ],
  apps: [],

  routes: [
    {
      path: '/',
      priority: '1.0',
      changefreq: 'monthly',
      meta: {
        title: 'mycelium-sync - a blind relay for Mycelium colonies',
        description:
          'A self-hosted Gistory relay for encrypted Mycelium foraging, receipts, and colony data. The relay stores ciphertext and never sees a passphrase.',
      },
    },
    {
      path: '/relay',
      priority: '0.9',
      changefreq: 'monthly',
      meta: {
        title: 'Relay - connect a forager to mycelium-sync',
        description:
          'Create a colony, join a device, claim shards, and publish signed receipts against the mycelium-sync relay.',
      },
    },
    {
      path: '/security',
      priority: '0.8',
      changefreq: 'monthly',
      meta: {
        title: 'Security - what the mycelium-sync relay sees',
        description:
          'The relay stores opaque encrypted snapshots. It sees chain ids, device names, sizes, timestamps, and IPs, and it never receives a passphrase.',
      },
    },
    {
      path: '/terms',
      priority: '0.3',
      changefreq: 'yearly',
      meta: {
        title: 'Terms | mycelium-sync',
        description:
          'Terms for the mycelium-sync relay: what the service promises, what it does not, and how to stop using it.',
      },
    },
    {
      path: '/privacy',
      priority: '0.3',
      changefreq: 'yearly',
      meta: {
        title: 'Privacy | mycelium-sync',
        description:
          'What the relay stores: encrypted snapshots, chain metadata, and operational logs. It never stores a passphrase or a plaintext.',
      },
    },
  ],

  notFound: {
    heading: '404',
    body: 'That page does not exist here.',
    primaryCta: { label: 'Back home', href: '/' },
  },
}
