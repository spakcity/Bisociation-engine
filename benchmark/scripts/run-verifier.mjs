/**
 * Runs all 100 claims through the solver.
 *
 *   node benchmark/scripts/run-verifier.mjs
 *
 * No key, no network, no clock. Rerunning this must produce a byte-identical
 * file; the determinism script asserts exactly that.
 */

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { emptyVerdictDistribution } from '../../src/types.ts';
import { buildBenchmarkPairs } from '../corrupt.js';
import { solve } from '../solve.js';

const DATA_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../data');

/** Enough chain to render a receipt; the rest is weight the page never uses. */
const PATHS_KEPT = 3;

function trim(result) {
  return { ...result, paths: result.paths.slice(0, PATHS_KEPT) };
}

const net = JSON.parse(await readFile(resolve(DATA_DIR, 'network.json'), 'utf8'));
const meta = JSON.parse(await readFile(resolve(DATA_DIR, 'network.meta.json'), 'utf8'));
const pairs = buildBenchmarkPairs();

const distributionCorrect = emptyVerdictDistribution();
const distributionCorrupted = emptyVerdictDistribution();

const results = pairs.map((pair) => {
  const correct = solve(pair.correct, net);
  const corrupted = solve(pair.corrupted, net);

  distributionCorrect[correct.verdict]++;
  distributionCorrupted[corrupted.verdict]++;

  return {
    pairId: pair.id,
    drug: pair.drug,
    disease: pair.disease,
    mechanismNote: pair.mechanismNote,
    invertedField: pair.invertedField,
    claimCorrect: pair.correct,
    claimCorrupted: pair.corrupted,
    correct: trim(correct),
    corrupted: trim(corrupted),
  };
});

const out = {
  ranAt: new Date().toISOString(),
  networkBuiltAt: meta.builtAt,
  n: pairs.length,
  distributionCorrect,
  distributionCorrupted,
  results,
};

await writeFile(resolve(DATA_DIR, 'verifier.json'), `${JSON.stringify(out, null, 2)}\n`);

console.log('correct arm  ', distributionCorrect);
console.log('corrupted arm', distributionCorrupted);

const flipped = results.filter((r) => r.correct.verdict !== r.corrupted.verdict).length;
console.log(`\nverdict changed under inversion: ${flipped}/${pairs.length}`);
