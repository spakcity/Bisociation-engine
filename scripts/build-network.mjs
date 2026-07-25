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

  for (const required of ['source', 'target', 'source_genesymbol', 'target_genesymbol', 'is_stimulation', 'is_inhibition', 'references']) {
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
      // The UniProt columns are where complexes are marked; the genesymbol
      // columns render them as an underscore-joined list with no marker.
      fromId: f[col.source],
      toId: f[col.target],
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

/**
 * A row's sign, or 0 when the databases do not agree.
 *
 * Both flags true is not rare and not a data error — STAT3 to IL6 is recorded
 * as stimulating and inhibiting by different resources. The consensus columns
 * are OmniPath's own aggregation across those resources, so they break the tie.
 * When consensus is also split, the honest answer is unknown, and an unknown
 * edge poisons its whole path rather than guessing a direction.
 */
export function rowSign(row) {
  if (row.isStimulation && row.isInhibition) {
    if (row.consensusStimulation && !row.consensusInhibition) return 1
    if (row.consensusInhibition && !row.consensusStimulation) return -1
    return 0
  }
  if (row.isStimulation) return 1
  if (row.isInhibition) return -1
  return 0
}

/**
 * OmniPath models protein complexes as compound nodes. Walking them correctly
 * means deciding how a signal enters and leaves a complex, which is out of
 * scope. Dropped and counted, so the audit panel can state the limitation
 * instead of hiding it.
 *
 * The marker lives on the UniProt identifier (COMPLEX:P67870_P68400). The
 * genesymbol column renders the same node as CSNK2A1_CSNK2B with nothing to
 * distinguish it from a gene, so testing the symbol alone misses all 69k of
 * them. AMPK reaches the network only this way, which is why metformin is not
 * a viable demo pair.
 */
export function isComplexNode(uniprotId, symbol) {
  if (typeof uniprotId === 'string' && uniprotId.startsWith('COMPLEX:')) return true
  return typeof symbol !== 'string' || symbol.length === 0 || symbol.includes('_')
}

/** Counts only edges that survived selection — raw row counts overstate what the solver can walk. */
function reportCoverage(edges) {
  const touches = new Map()
  for (const r of edges) {
    touches.set(r.from, (touches.get(r.from) ?? 0) + 1)
    if (r.to !== r.from) touches.set(r.to, (touches.get(r.to) ?? 0) + 1)
  }

  console.log('\n[network] coverage for demo genes (usable signed edges touching each):')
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

/**
 * Reduce raw rows to signed, directed, gene-to-gene edges.
 * Every exclusion is counted; a network you cannot account for is not evidence.
 */
export function selectUsableRows(rows) {
  const stats = {
    total: rows.length,
    skippedComplex: 0,
    skippedUndirected: 0,
    skippedUnsigned: 0,
    skippedSelfLoop: 0,
    kept: 0,
  }
  const kept = []

  for (const row of rows) {
    if (isComplexNode(row.fromId, row.from) || isComplexNode(row.toId, row.to)) {
      stats.skippedComplex++
      continue
    }
    if (!row.isDirected) {
      stats.skippedUndirected++
      continue
    }
    if (row.from === row.to) {
      stats.skippedSelfLoop++
      continue
    }
    const sign = rowSign(row)
    if (sign === 0) {
      stats.skippedUnsigned++
      continue
    }
    kept.push({ from: row.from, to: row.to, sign, references: row.references })
    stats.kept++
  }

  return { edges: kept, stats }
}

/** Up to this many PMIDs are carried per edge, for the receipt panel's links. */
const PMIDS_PER_EDGE = 3

/**
 * OmniPath prefixes each reference with the resource that curated it, as in
 * "CollecTRI:9372929;TRRUST:7876168". The same publication therefore appears
 * once per resource that cited it, so counting raw entries inflates nRefs.
 * Strip the prefix, keep distinct PMIDs, preserve first-seen order.
 */
export function parsePmids(references) {
  if (typeof references !== 'string' || references.length === 0) return []
  const seen = new Set()
  for (const entry of references.split(';')) {
    const pmid = entry.slice(entry.lastIndexOf(':') + 1).trim()
    if (/^\d+$/.test(pmid)) seen.add(pmid)
  }
  return [...seen]
}

/**
 * Collapse the several rows OmniPath returns for one ordered pair — RELA to TNF
 * arrives once from CollecTRI and again from CollecTRI2 — into a single edge.
 *
 * When two resources disagree on the sign the edge becomes unknown rather than
 * majority-ruled. Sign consistency is only worth anything if a disagreement in
 * the source data shows up as a disagreement in the verdict.
 */
export function mergeEdges(edges) {
  const merged = new Map()
  let signConflicts = 0

  for (const edge of edges) {
    const key = `${edge.from}\u0000${edge.to}`
    const pmids = parsePmids(edge.references)
    const existing = merged.get(key)

    if (existing == null) {
      merged.set(key, {
        from: edge.from,
        to: edge.to,
        sign: edge.sign,
        pmids: new Set(pmids),
      })
      continue
    }

    for (const pmid of pmids) existing.pmids.add(pmid)

    if (existing.sign !== 0 && existing.sign !== edge.sign) {
      existing.sign = 0
      signConflicts++
    }
  }

  const out = []
  for (const edge of merged.values()) {
    if (edge.sign === 0) continue
    out.push({
      from: edge.from,
      to: edge.to,
      sign: edge.sign,
      nRefs: edge.pmids.size,
      pmids: [...edge.pmids].slice(0, PMIDS_PER_EDGE),
    })
  }

  return { edges: out, signConflicts, droppedToConflict: merged.size - out.length }
}

/**
 * Build the SignedNetwork adjacency from src/types.ts: a map of gene symbol to
 * its OUTGOING edges only, each edge the tuple [target, sign, nRefs, pmids].
 * Tuples rather than objects because the key names would otherwise repeat
 * 61,000 times in the shipped JSON.
 */
export function buildAdjacency(edges) {
  const net = {}
  for (const edge of edges) {
    const list = (net[edge.from] ??= [])
    list.push([edge.to, edge.sign, edge.nRefs, edge.pmids.join(',')])
  }
  // Strongest evidence first, so a truncated enumeration keeps the best paths.
  for (const list of Object.values(net)) list.sort((a, b) => b[2] - a[2])
  return net
}

async function main() {
  const tsv = await fetchTsv()
  const rows = parseTsv(tsv)
  console.log(`[network] parsed ${rows.length} interaction rows`)

  const { edges, stats } = selectUsableRows(rows)
  console.log('\n[network] row selection:')
  console.log(`  complex endpoints  ${String(stats.skippedComplex).padStart(7)}`)
  console.log(`  undirected         ${String(stats.skippedUndirected).padStart(7)}`)
  console.log(`  unsigned           ${String(stats.skippedUnsigned).padStart(7)}`)
  console.log(`  self loops         ${String(stats.skippedSelfLoop).padStart(7)}`)
  console.log(`  kept               ${String(stats.kept).padStart(7)}`)
  console.log(`[network] ${edges.length} signed directed gene-to-gene edges`)

  const { edges: unique, signConflicts, droppedToConflict } = mergeEdges(edges)
  console.log('\n[network] edge merge:')
  console.log(`  distinct pairs     ${String(unique.length).padStart(7)}`)
  console.log(`  sign conflicts     ${String(signConflicts).padStart(7)}`)
  console.log(`  dropped as unknown ${String(droppedToConflict).padStart(7)}`)
  reportCoverage(unique)

  const net = buildAdjacency(unique)
  const symbols = Object.keys(net)
  const targets = new Set()
  for (const list of Object.values(net)) for (const e of list) targets.add(e[0])

  const meta = {
    builtAt: new Date().toISOString(),
    datasets: ['omnipath', 'dorothea (levels A-C)', 'collectri'],
    nodeCount: new Set([...symbols, ...targets]).size,
    edgeCount: unique.length,
    skippedComplexEdges: stats.skippedComplex,
  }

  await writeFile(join(ROOT, 'public', 'omnipath.json'), JSON.stringify(net), 'utf8')
  await writeFile(join(ROOT, 'public', 'omnipath.meta.json'), JSON.stringify(meta, null, 2), 'utf8')

  const bytes = (await stat(join(ROOT, 'public', 'omnipath.json'))).size
  console.log(`\n[network] wrote public/omnipath.json — ${(bytes / 1e6).toFixed(2)}MB`)
  console.log(`[network] ${symbols.length} source symbols, ${meta.nodeCount} nodes, ${meta.edgeCount} edges`)
  if (bytes > 8e6) {
    console.log('[network] warning: over the 8MB budget, consider pruning nRefs < 2')
  }
}

main().catch((err) => {
  console.error(`[network] failed: ${err.message}`)
  process.exit(1)
})
