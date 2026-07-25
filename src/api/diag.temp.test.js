import { it } from 'vitest'
import { readFileSync, writeFileSync } from 'node:fs'
import { decompose } from './llm'
import { fetchDrugData } from './pubchem'
import { selectCandidates } from '../engine/select'
import { resolveSymbol, outDegree } from '../types'
import { DEMO_ALIASES } from '../engine/select'

globalThis.fetch = ((orig) => (url, init) =>
  orig(typeof url === 'string' && url.startsWith('/') ? `http://localhost:5173${url}` : url, init))(
  globalThis.fetch,
)

const net = JSON.parse(readFileSync('public/omnipath.json', 'utf8'))
const DRUG = process.env.PROBE_DRUG ?? 'metformin'
const DISEASE = process.env.PROBE_DISEASE ?? 'type 2 diabetes'

it(
  'diagnoses selection',
  async () => {
    const out = []
    const log = (...p) => out.push(p.join(' '))

    const drugData = await fetchDrugData(DRUG)
    const { drugNodes, diseaseNodes } = await decompose(drugData, DISEASE, null)

    const describe = (n) => {
      const r = resolveSymbol(n.symbol, net, DEMO_ALIASES)
      const verdict = r.ok ? `OK ${r.symbol} out=${outDegree(net, r.symbol)}` : `FAIL ${r.reason}`
      return `  ${String(n.symbol).padEnd(14)} ${verdict.padEnd(26)} ${n.category}/${n.label}`
    }

    log(`${DRUG} / ${DISEASE}`)
    log('\nDRUG NODES')
    for (const n of drugNodes) log(describe(n))
    log('\nDISEASE NODES')
    for (const n of diseaseNodes) log(describe(n))

    const { candidates, rejected, deferredCount } = selectCandidates(drugNodes, diseaseNodes, net)
    log(`\ncandidates=${candidates.length} rejected=${rejected.length} deferred=${deferredCount}`)
    for (const c of candidates) log(`  CAND ${c.targetSymbol} -> ${c.diseaseGeneSymbol}`)

    const reasons = {}
    for (const r of rejected) reasons[r.reason ?? r.status ?? 'unknown'] = (reasons[r.reason ?? r.status ?? 'unknown'] ?? 0) + 1
    log(`\nREJECTION REASONS ${JSON.stringify(reasons, null, 1)}`)
    log(`sample rejected: ${JSON.stringify(rejected[0])}`)

    writeFileSync(`diag-${DRUG}.txt`, out.join('\n'), 'utf8')
  },
  120000,
)
