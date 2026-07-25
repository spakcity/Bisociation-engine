// Builds public/omnipath.json — the signed causal network Popper's solver
// walks. Run once, commit the output. Nothing fetches OmniPath at demo time.
//
//   npm run build:network
//
// The raw TSV is cached under .cache/ so re-runs while iterating on the
// transform do not re-download ~50MB.

import { mkdir, readFile, writeFile, stat } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const CACHE_DIR = join(ROOT, '.cache')
const CACHE_TSV = join(CACHE_DIR, 'omnipath.tsv')

// dorothea and collectri carry the signed transcription-factor to gene edges.
// Without them there is a hole between signalling and gene expression and most
// paths die at the last hop: TNF has 29 rows on omnipath alone, 219 with these.
const QUERY = new URLSearchParams({
  genesymbols: '1',
  fields: 'references,curation_effort',
  organisms: '9606',
  datasets: 'omnipath,dorothea,collectri',
  dorothea_levels: 'A,B,C',
  format: 'tsv',
})

const SOURCE_URL = `https://omnipathdb.org/interactions?${QUERY}`

/** Genes the demo pairs depend on. Under ~50 rows each is too sparse to demo. */
const COVERAGE_GENES = [
  'JAK2', 'STAT3', 'STAT1', 'MTOR', 'ABL1',
  'NR3C1', 'RELA', 'TNF', 'IL6', 'CRKL',
]

async function exists(path) {
  try {
    await stat(path)
    return true
  } catch {
    return false
  }
}

async function fetchTsv() {
  if (await exists(CACHE_TSV)) {
    console.log(`[network] using cached TSV at ${CACHE_TSV}`)
    return readFile(CACHE_TSV, 'utf8')
  }

  console.log(`[network] fetching ${SOURCE_URL}`)
  const res = await fetch(SOURCE_URL)
  if (!res.ok) {
    throw new Error(`OmniPath returned HTTP ${res.status}`)
  }

  const tsv = await res.text()
  await mkdir(CACHE_DIR, { recursive: true })
  await writeFile(CACHE_TSV, tsv, 'utf8')
  console.log(`[network] cached ${(tsv.length / 1e6).toFixed(1)}MB`)
  return tsv
}

/**
 * OmniPath column order is stable but reading by name rather than index means
 * a schema change surfaces as a clear error instead of silently shifted data.
 */
function parseTsv(tsv) {
  const lines = tsv.split('\n').filter((l) => l.length > 0)
  if (lines.length === 0) throw new Error('Empty TSV from OmniPath.')

  const header = lines[0].split('\t')
  const col = {}
  for (const [i, name] of header.entries()) col[name] = i

  for (const required of ['source_genesymbol', 'target_genesymbol', 'is_stimulation', 'is_inhibition', 'references']) {
    if (col[required] == null) {
      throw new Error(`OmniPath schema changed: no "${required}" column.`)
    }
  }

  const rows = []
  for (let i = 1; i < lines.length; i++) {
    const f = lines[i].split('\t')
    rows.push({
      from: f[col.source_genesymbol],
      to: f[col.target_genesymbol],
      isDirected: f[col.is_directed] === 'True',
      isStimulation: f[col.is_stimulation] === 'True',
      isInhibition: f[col.is_inhibition] === 'True',
      consensusStimulation: f[col.consensus_stimulation] === 'True',
      consensusInhibition: f[col.consensus_inhibition] === 'True',
      references: f[col.references] ?? '',
    })
  }
  return rows
}

function reportCoverage(rows) {
  const touches = new Map()
  for (const r of rows) {
    touches.set(r.from, (touches.get(r.from) ?? 0) + 1)
    if (r.to !== r.from) touches.set(r.to, (touches.get(r.to) ?? 0) + 1)
  }

  console.log('\n[network] coverage for demo genes (rows touching each):')
  let sparse = 0
  for (const gene of COVERAGE_GENES) {
    const n = touches.get(gene) ?? 0
    const flag = n < 50 ? '  <-- sparse' : ''
    if (n < 50) sparse++
    console.log(`  ${gene.padEnd(8)} ${String(n).padStart(5)}${flag}`)
  }
  if (sparse > 0) {
    console.log(`[network] warning: ${sparse} demo gene(s) under 50 rows`)
  }
}

async function main() {
  const tsv = await fetchTsv()
  const rows = parseTsv(tsv)
  console.log(`[network] parsed ${rows.length} interaction rows`)
  reportCoverage(rows)
}

main().catch((err) => {
  console.error(`[network] failed: ${err.message}`)
  process.exit(1)
})
