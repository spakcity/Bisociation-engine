import { it } from 'vitest'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fetchDrugData } from './pubchem'
import { decompose } from './llm'

globalThis.fetch = ((orig) => (url, init) =>
  orig(typeof url === 'string' && url.startsWith('/') ? `http://localhost:5173${url}` : url, init))(
  globalThis.fetch,
)

const PAIRS = [
  { id: 'tofacitinib-ra', drug: 'tofacitinib', disease: 'rheumatoid arthritis' },
  { id: 'imatinib-cml', drug: 'imatinib', disease: 'chronic myeloid leukemia' },
  { id: 'rosiglitazone-t2d', drug: 'rosiglitazone', disease: 'type 2 diabetes' },
  { id: 'dexamethasone-ra', drug: 'dexamethasone', disease: 'rheumatoid arthritis' },
]

it(
  'builds demo fixtures',
  async () => {
    const out = join(process.cwd(), 'public/demo')
    await mkdir(out, { recursive: true })

    for (const pair of PAIRS) {
      const drugData = await fetchDrugData(pair.drug)
      const { drugNodes, diseaseNodes } = await decompose(drugData, pair.disease, null)
      await writeFile(
        join(out, `${pair.id}.json`),
        JSON.stringify(
          {
            drug: pair.drug,
            disease: pair.disease,
            drugName: drugData.name,
            drugData,
            drugNodes,
            diseaseNodes,
          },
          null,
          2,
        ),
      )
    }
  },
  300000,
)
