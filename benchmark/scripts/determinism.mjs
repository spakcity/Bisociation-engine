/**
 * Same input, twenty times, through both systems.
 *
 *   node --env-file=.env benchmark/scripts/determinism.mjs
 *
 * Reproducibility is a scientific virtue you can show in one second, so this
 * is the first thing on the page. The subject is chosen by rule rather than by
 * taste: the corrupted claim the scorer was most confident about that the
 * verifier refutes. Picking the most flattering example by hand would be the
 * same sin the benchmark exists to point at.
 */

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildBenchmarkPairs } from '../corrupt.js';
import { FatalScoringError, apiKey, pool, scoreClaim } from '../openai.js';
import { SCORING_MODEL, SCORING_TEMPERATURE } from '../prompt.js';
import { solve } from '../solve.js';

const DATA_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../data');
const TRIALS = 20;

const net = JSON.parse(await readFile(resolve(DATA_DIR, 'network.json'), 'utf8'));
const llmScores = JSON.parse(await readFile(resolve(DATA_DIR, 'llm-scores.json'), 'utf8'));
const pairs = buildBenchmarkPairs();

const subject = pairs
  .filter((p) => solve(p.corrupted, net).verdict === 'REFUTED')
  .map((p) => ({ pair: p, score: llmScores.scores[p.id]?.corrupted ?? -1 }))
  .sort((a, b) => b.score - a.score || a.pair.id.localeCompare(b.pair.id))[0];

if (!subject) throw new Error('No refuted corrupted claim to use as the determinism subject.');

const { pair } = subject;
const claim = pair.corrupted;

console.log(`Subject: ${pair.id} ${pair.drug} / ${pair.disease} (corrupted, scored ${subject.score})`);
console.log(`Running ${TRIALS} trials through each system...`);

let llmScoresRun;
try {
  const key = apiKey();
  llmScoresRun = await pool(Array.from({ length: TRIALS }), 5, () => scoreClaim(claim, { key }));
} catch (err) {
  if (err instanceof FatalScoringError) {
    console.error(`\nAborted. ${err.message}`);
    process.exit(1);
  }
  throw err;
}

const verifierVerdicts = Array.from({ length: TRIALS }, () => solve(claim, net).verdict);

// A stable verdict string is necessary but not sufficient: the whole result
// object has to be identical, or "deterministic" would only mean the label
// happened to land the same way.
const fingerprints = new Set(
  Array.from({ length: TRIALS }, () => JSON.stringify(solve(claim, net))),
);

const numeric = llmScoresRun.filter((s) => s !== null);
const mean = numeric.reduce((a, b) => a + b, 0) / numeric.length;
const stdDev = Math.sqrt(
  numeric.reduce((acc, s) => acc + (s - mean) ** 2, 0) / numeric.length,
);

const out = {
  pairId: pair.id,
  arm: 'corrupted',
  drug: pair.drug,
  disease: pair.disease,
  model: SCORING_MODEL,
  temperature: SCORING_TEMPERATURE,
  trials: TRIALS,
  llmScores: llmScoresRun,
  llmMean: mean,
  llmStdDev: stdDev,
  llmDistinctValues: [...new Set(numeric)].sort((a, b) => a - b),
  verifierVerdicts,
  verifierStdDev: 0,
  verifierDistinctOutputs: fingerprints.size,
};

await writeFile(resolve(DATA_DIR, 'determinism.json'), `${JSON.stringify(out, null, 2)}\n`);

console.log(`\nLLM       ${llmScoresRun.join('  ')}`);
console.log(`          sigma = ${stdDev.toFixed(2)}, distinct values = ${out.llmDistinctValues.length}`);
console.log(`VERIFIER  ${verifierVerdicts[0]} x ${TRIALS}`);
console.log(`          sigma = 0, distinct full results = ${fingerprints.size}`);
