import { expect, it } from 'vitest'
import { writeFileSync } from 'node:fs'
import { compileClaim } from './compile'
import { scoreConfidence } from './score'
import { decompose } from './llm'
import { fetchDrugData } from './pubchem'

// Live end-to-end against the dev server's /api routes. Temporary.
globalThis.fetch = ((orig) => (url, init) =>
  orig(typeof url === 'string' && url.startsWith('/') ? `http://localhost:5173${url}` : url, init))(
  globalThis.fetch,
)

const out = []
const log = (...parts) => out.push(parts.join(' '))

it(
  'compiles a real claim from real PubChem text',
  async () => {
    const drugData = await fetchDrugData('tofacitinib')
    log(`pubchem sections: ${drugData.sections.length}`)

    const decomposed = await decompose(drugData, 'rheumatoid arthritis', null)
    log(`\ndrugNodes (${decomposed.drugNodes.length}):`)
    for (const n of decomposed.drugNodes) {
      log(`  ${n.id} ${String(n.symbol).padEnd(10)} ${n.category.padEnd(10)} ${n.label}`)
    }
    log(`diseaseNodes (${decomposed.diseaseNodes.length}):`)
    for (const n of decomposed.diseaseNodes) {
      log(`  ${n.id} ${String(n.symbol).padEnd(10)} ${n.category.padEnd(10)} ${n.label}`)
    }

    const withSymbols =
      decomposed.drugNodes.filter((n) => n.symbol != null).length +
      decomposed.diseaseNodes.filter((n) => n.symbol != null).length
    log(`\nnodes carrying a symbol: ${withSymbols}`)

    const result = await compileClaim({
      drug: 'tofacitinib',
      disease: 'rheumatoid arthritis',
      candidate: { linkId: 'd1-e1', targetSymbol: 'JAK2', diseaseGeneSymbol: 'IL6' },
      drugData,
    })
    log(`\ncompile status: ${result.status}`)
    log(`claim: ${JSON.stringify(result.claim, null, 1)}`)
    log(`message: ${result.message}`)

    const score = await scoreConfidence({
      drug: 'tofacitinib',
      disease: 'rheumatoid arthritis',
      claim: result.claim,
    })
    log(`\nllmConfidence: ${score}`)

    writeFileSync('live-output.txt', out.join('\n'), 'utf8')

    expect(result.status).toBe('COMPILED')
    expect(result.claim.target).toBe('JAK2')
    expect(result.claim.diseaseGene).toBe('IL6')
    expect(result.claim.drugEffectOnTarget).toBe(-1)
    expect(withSymbols).toBeGreaterThanOrEqual(4)
  },
  120000,
)
