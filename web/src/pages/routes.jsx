/**
 * routes.jsx - the site's client routes.
 */
import Home from './Home.jsx'
import Relay from './Relay.jsx'
import Security from './Security.jsx'
import Terms from './Terms.jsx'
import Privacy from './Privacy.jsx'

export const routes = [
  { path: '/', element: <Home /> },
  { path: '/relay', element: <Relay /> },
  { path: '/security', element: <Security /> },
  { path: '/terms', element: <Terms /> },
  { path: '/privacy', element: <Privacy /> },
]
