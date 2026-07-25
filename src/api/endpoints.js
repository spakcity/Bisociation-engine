// Where the browser sends requests.
//
// Everything goes through this app's own /api routes rather than straight to
// third parties. Two reasons: the OpenAI key stays on the server instead of
// being inlined into the bundle, and the keyless public APIs get a CORS-clean
// origin that exists in a deployed build. Vite's dev proxies only existed while
// `npm run dev` was running, so a deployed build used to 404 on every call.

export const LLM_URL = '/api/llm'

/** @param {'pubchem'|'clinicaltrials'|'opentargets'|'disgenet'} host */
export function proxyUrl(host, path) {
  return `/api/proxy?host=${host}&path=${encodeURIComponent(path)}`
}
