// Read-only relay for the keyless public APIs.
//
// These are all GET-only, unauthenticated, and would work directly from the
// browser except for CORS. In development Vite's proxy handles them; in a
// deployed build that proxy does not exist, which is why every PubChem call
// returned 404 before this function existed.
//
// Called as /api/proxy?host=pubchem&path=/rest/pug/compound/name/imatinib/cids/JSON

const HOSTS = {
  pubchem: 'https://pubchem.ncbi.nlm.nih.gov',
  clinicaltrials: 'https://clinicaltrials.gov',
  opentargets: 'https://api.platform.opentargets.org',
  disgenet: 'https://www.disgenet.org',
}

/** DisGeNET is the one source needing a key, and it is the user's own, entered in the UI. */
const FORWARDS_AUTH = new Set(['disgenet'])

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Use GET.' })
  }

  const { host, path } = req.query
  const base = HOSTS[host]

  // An allowlist rather than a full URL parameter. A relay that forwards to any
  // host is an open proxy, and this one is about to sit on a public domain.
  if (!base) {
    return res.status(400).json({ error: `Unknown host "${host}".` })
  }
  if (typeof path !== 'string' || !path.startsWith('/')) {
    return res.status(400).json({ error: 'path must start with "/".' })
  }

  const headers = { Accept: 'application/json' }
  if (FORWARDS_AUTH.has(host) && typeof req.headers.authorization === 'string') {
    headers.Authorization = req.headers.authorization
  }

  try {
    const upstream = await fetch(`${base}${path}`, { headers })

    const text = await upstream.text()
    res.status(upstream.status)
    res.setHeader('Content-Type', upstream.headers.get('content-type') ?? 'application/json')
    // These sources change on the order of weeks; a short edge cache keeps a
    // demo rerun from waiting on PubChem twice.
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600')
    return res.send(text)
  } catch (err) {
    return res.status(502).json({ error: `Upstream request failed: ${err.message}` })
  }
}
