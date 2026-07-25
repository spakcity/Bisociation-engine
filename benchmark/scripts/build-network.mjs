/**
 * Builds the signed causal network the verifier reasons over.
 *
 * Output is a plain adjacency map (SignedNetwork in src/types.ts): each key is
 * an HGNC symbol, each value its OUTGOING edges. The keys are the sole
 * authority on what counts as a real gene anywhere in the benchmark.
 *
 *   node --experimental-strip-types benchmark/scripts/build-network.mjs
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = resolve(HERE, '../data');

const BASE = 'https://omnipathdb.org/interactions';

/**
 * DoRothEA and CollecTRI carry the signed transcription-factor to gene edges.
 * Without them there is a hole between signalling and gene expression and most
 * paths die at the last hop. DoRothEA is restricted to confidence levels A-C;
 * D and E are largely predicted rather than curated.
 */
const SOURCES = [
  { name: 'omnipath', params: { datasets: 'omnipath' } },
  { name: 'dorothea', params: { datasets: 'dorothea', dorothea_levels: 'A,B,C' } },
  { name: 'collectri', params: { datasets: 'collectri' } },
];

function url(params) {
  const q = new URLSearchParams({
    genesymbols: '1',
    fields: 'references,curation_effort',
    organisms: '9606',
    format: 'tsv',
    ...params,
  });
  return `${BASE}?${q}`;
}

function isTrue(v) {
  return v === 'True' || v === '1' || v === 'true';
}

/**
 * A row may assert stimulation and inhibition at once when curators disagree.
 * The consensus columns break that tie; if they also disagree the edge is
 * genuinely unknown and must be 0, which poisons any path through it. That is
 * the correct outcome — an unknown step cannot support a verdict.
 */
function resolveSign(row) {
  const stim = isTrue(row.is_stimulation);
  const inhib = isTrue(row.is_inhibition);

  if (stim && !inhib) return 1;
  if (inhib && !stim) return -1;

  if (stim && inhib) {
    const cStim = isTrue(row.consensus_stimulation);
    const cInhib = isTrue(row.consensus_inhibition);
    if (cStim && !cInhib) return 1;
    if (cInhib && !cStim) return -1;
  }

  return 0;
}

/**
 * The references column repeats one PMID per curating source:
 *   "HINT:11779507;SPIKE:12524467;KEA:10660611;HPRD:11779507"
 * Counting raw tokens inflates nRefs several-fold and corrupts path ranking,
 * so strip the source prefix and dedupe before counting.
 */
function parsePmids(raw) {
  if (!raw) return [];
  const out = new Set();
  for (const token of raw.split(';')) {
    const trimmed = token.trim();
    if (!trimmed) continue;
    const colon = trimmed.lastIndexOf(':');
    const pmid = colon === -1 ? trimmed : trimmed.slice(colon + 1);
    if (/^\d+$/.test(pmid)) out.add(pmid);
  }
  return [...out];
}

function parseTsv(text) {
  const lines = text.split('\n');
  const header = lines[0].split('\t');
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i]) continue;
    const cells = lines[i].split('\t');
    const row = {};
    for (let c = 0; c < header.length; c++) row[header[c]] = cells[c];
    rows.push(row);
  }
  return rows;
}

async function fetchSource(source) {
  const res = await fetch(url(source.params));
  if (!res.ok) throw new Error(`${source.name}: HTTP ${res.status}`);
  const text = await res.text();
  const rows = parseTsv(text);
  console.log(`  ${source.name}: ${rows.length} rows`);
  return rows;
}

async function main() {
  const stats = {
    rowsTotal: 0,
    skippedComplexEdges: 0,
    skippedUndirected: 0,
    skippedMissingSymbol: 0,
    signConflicts: 0,
  };

  /** `${from}\t${to}` -> { signs:Set, pmids:Set } */
  const edges = new Map();

  console.log('Fetching OmniPath...');
  for (const source of SOURCES) {
    const rows = await fetchSource(source);
    stats.rowsTotal += rows.length;

    for (const row of rows) {
      const from = row.source_genesymbol;
      const to = row.target_genesymbol;

      if (!from || !to) {
        stats.skippedMissingSymbol++;
        continue;
      }

      // OmniPath models protein complexes as compound nodes. The marker lives
      // on the UniProt columns; the genesymbol columns render a complex as an
      // underscore-joined pseudo-symbol (PRKAA1_PRKAA2_...) that looks like a
      // gene but is not one. Checking the symbol column alone lets every
      // complex into the network under a fake name.
      if (row.source?.startsWith('COMPLEX:') || row.target?.startsWith('COMPLEX:')) {
        stats.skippedComplexEdges++;
        continue;
      }

      // A causal chain needs direction. Undirected rows assert interaction,
      // not influence, and cannot carry a sign through a path.
      if (!isTrue(row.is_directed)) {
        stats.skippedUndirected++;
        continue;
      }

      const key = `${from}\t${to}`;
      let entry = edges.get(key);
      if (!entry) {
        entry = { signs: new Set(), pmids: new Set() };
        edges.set(key, entry);
      }
      entry.signs.add(resolveSign(row));
      for (const pmid of parsePmids(row.references)) entry.pmids.add(pmid);
    }
  }

  const net = {};
  for (const [key, entry] of edges) {
    const [from, to] = key.split('\t');

    // Datasets may disagree on an edge's sign. Agreement collapses to that
    // sign; disagreement is unknown, never a majority vote.
    const nonZero = [...entry.signs].filter((s) => s !== 0);
    let sign = 0;
    if (nonZero.length === 1) {
      sign = nonZero[0];
    } else if (nonZero.length > 1) {
      stats.signConflicts++;
    }

    const pmids = [...entry.pmids];
    (net[from] ??= []).push([to, sign, pmids.length, pmids.slice(0, 3).join(',')]);

    // Every symbol must be a key so isNetworkSymbol() recognises sink genes.
    net[to] ??= [];
  }

  const meta = {
    builtAt: new Date().toISOString(),
    datasets: SOURCES.map((s) => s.name),
    nodeCount: Object.keys(net).length,
    edgeCount: edges.size,
    skippedComplexEdges: stats.skippedComplexEdges,
    skippedUndirected: stats.skippedUndirected,
    signConflicts: stats.signConflicts,
    signedEdgeCount: Object.values(net)
      .flat()
      .filter((e) => e[1] !== 0).length,
  };

  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(resolve(DATA_DIR, 'network.json'), JSON.stringify(net));
  await writeFile(
    resolve(DATA_DIR, 'network.meta.json'),
    `${JSON.stringify(meta, null, 2)}\n`,
  );

  console.table(meta);
}

await main();
