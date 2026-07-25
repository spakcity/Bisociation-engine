import { expect, it } from 'vitest'
import { readFileSync, writeFileSync } from 'node:fs'
import { decompose } from './llm'
import { fetchDrugData } from './pubchem'
import { runPopperPass } from '../engine/pipeline'
import { signGlyph } from '../ui/verdict'

globalThis.fetch = ((orig) => (url, init) =>
  orig(typeof url === 'string' && url.startsWith('/') ? `http://localhost:5173${url}` : url, init))(
  globalThis.fetch,
)

const net = JSON.parse(readFileSync('public/omnipath.json', 'utf8'))

const DRUG = process.env.PROBE_DRUG ?? 'tofacitinib'
const DISEASE = process.env.PROBE_DISEASE ?? 'rheumatoid arthritis'

it(
  'runs a full live pass',
  async () => {
    const out = []
    const log = (...p) => out.push(p.join(' '))

    const drugData = await fetchDrugData(DRUG)
    const { drugNodes, diseaseNodes } = await decompose(drugData, DISEASE, null)

    const scores = new Map()
    const result = await runPopperPass({
      drug: DRUG,
      disease: DISEASE,
      drugNodes,
      diseaseNodes,
      drugData,
      net,
      onScore: (linkId, score) => scores.set(linkId, score),
      onTier3: (t) => log(`TIER3 ${t.status}: ${t.trials[0]?.nctId ?? 'none'} ${t.trials[0]?.whyStopped ?? ''}`),
    })

    // Confidence is scored after the verdict is on screen, so let it arrive.
    await new Promise((r) => setTimeout(r, 8000))

    log(`\n${DRUG} / ${DISEASE}`)
    log(`compiled ${result.hypotheses.length}, not groundable ${result.rejectedCount}, deferred ${result.deferredCount}`)

    const tally = {}
    log('\nVERDICTS')
    for (const h of result.hypotheses) {
      tally[h.finalVerdict] = (tally[h.finalVerdict] ?? 0) + 1
      const best = h.tier1.paths[0]
      const chain =
        best == null
          ? '(no path)'
          : [h.claim.target, ...best.steps.map((s) => s.to)].join(' -> ')
      const factors = best == null ? '' : [h.claim.drugEffectOnTarget, ...best.steps.map((s) => s.sign)].map(signGlyph).join('*')
      log(
        `  ${h.claim.target.padEnd(8)} -> ${h.claim.diseaseGene.padEnd(8)} ${h.finalVerdict.padEnd(13)} ` +
          `hops=${h.tier1.hops} paths=${String(h.tier1.totalPathsFound).padStart(3)} ` +
          `C=${h.tier1.consistentCount} R=${h.tier1.refutedCount} llm=${scores.get(h.linkId) ?? '-'}`,
      )
      log(`      ${chain}   ${factors}`)
      log(`      ${h.tier1.explanation}`)
      log(`      sign=${h.claim.drugEffectOnTarget} quote="${h.claim.sourceQuote}"`)
      log(`      notes=${h.claim.extractionNotes}`)
    }

    log(`\nSPREAD ${JSON.stringify(tally)}`)
    log(`\nTIER4 sample: ${JSON.stringify(result.hypotheses[0]?.tier4)}`)

    writeFileSync(`live-${DRUG}.txt`, out.join('\n'), 'utf8')
    expect(result.hypotheses.length).toBeGreaterThan(0)
  },
  180000,
)
