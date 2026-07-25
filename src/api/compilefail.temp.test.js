import { it } from 'vitest'
import { writeFileSync } from 'node:fs'
import { fetchDrugData } from './pubchem'
import { compileClaim } from './compile'

globalThis.fetch = ((orig) => (url, init) =>
  orig(typeof url === 'string' && url.startsWith('/') ? `http://localhost:5173${url}` : url, init))(
  globalThis.fetch,
)

it(
  'shows why a candidate fails to compile',
  async () => {
    const drugData = await fetchDrugData('metformin')
    const out = []
    for (let i = 0; i < 3; i++) {
      const r = await compileClaim({
        drug: 'metformin',
        disease: 'type 2 diabetes',
        candidate: { linkId: 'd2-e9', targetSymbol: 'PRKAA1', diseaseGeneSymbol: 'PPARG' },
        drugData,
      })
      out.push(`attempt ${i}: status=${r.status}\n  message=${r.message}\n  claim=${JSON.stringify(r.claim)}`)
    }
    writeFileSync('diag-compilefail.txt', out.join('\n'), 'utf8')
  },
  120000,
)
