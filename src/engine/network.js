// Loads the signed network from the static bundle.
//
// A single fetch of a committed asset, not an API call. OmniPath is not queried
// at demo time: that decision removes CORS, latency, rate limits and venue wifi
// from the critical path in one go.

let cached = null
let meta = null

/**
 * The signed network, fetched once per session.
 *
 * The in-flight promise itself is cached, not just the result, so the dozen
 * concurrent compile calls that start together share one request instead of
 * each pulling 2MB.
 */
export function loadNetwork() {
  cached ??= fetch('/omnipath.json')
    .then((res) => {
      if (!res.ok) throw new Error(`Signed network unavailable (HTTP ${res.status}).`)
      return res.json()
    })
    .catch((err) => {
      cached = null
      throw err
    })
  return cached
}

/** Provenance for the audit section: dataset list, edge counts, what was dropped. */
export function loadNetworkMeta() {
  meta ??= fetch('/omnipath.meta.json')
    .then((res) => (res.ok ? res.json() : null))
    .catch(() => null)
  return meta
}
