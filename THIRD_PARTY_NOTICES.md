# Third-party notices

## Gistory relay

The files under `functions/sync/`, `functions/_shared/`, `functions/api/health.ts`
(modified), `migrations/`, `schema.sql`, and `scripts/db-*.mjs` are derived
from [dhaupin/Gistory](https://github.com/dhaupin/Gistory) at tag `v1.2.0`,
commit `27125938`.

mycelium-sync additions that are not from Gistory: `functions/_middleware.ts`,
`functions/_relay/` (`route-limit.ts` and its edge `package.json`/lockfile),
`migrations/0014_rate_limit_d1.sql`, `scripts/check-route-limits.mjs`, and the
`rate_limits.reset_at` column in `schema.sql` (additive; the vendored handlers
and columns are unchanged).

MIT License

Copyright (c) 2026 dhaupin

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## @creadev.org/security

`functions/_relay/route-limit.ts` counts the per-route limits with
[@creadev.org/security](https://github.com/dhaupin/appstruct/tree/main/lib/security)
`0.5.1` (`rate-limit` and `rate-limit-d1`), pinned in
`functions/_relay/package.json` and bundled into the Pages worker. It brings
`@creadev.org/db` `0.4.0` as a dependency (type-only in the bundled code).

MIT License

Copyright (c) 2026 dhaupin

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## coreforge

The site shell is [coreforge](https://github.com/dhaupin/coreforge) 1.10.4,
MIT, copyright Creadev.org.
