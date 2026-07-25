/**
 * Scores all 100 claims (50 correct, 50 corrupted) with gpt-4o-mini.
 *
 *   node --env-file=.env benchmark/scripts/score-llm.mjs
 *
 * This is the arm of the experiment that needs nothing from the solver, so it
 * can run before any verifier work exists.
 */

import { writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildBenchmarkPairs } from '../corrupt.js';
import { FatalScoringError, apiKey, pool, scoreClaim } from '../openai.js';
import { SCORING_MODEL, SCORING_TEMPERATURE } from '../prompt.js';

const DATA_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../data');
const CONCURRENCY = 8;

const key = apiKey();
const pairs = buildBenchmarkPairs();

const tasks = pairs.flatMap((pair) => [
  { pairId: pair.id, arm: 'correct', claim: pair.correct },
  { pairId: pair.id, arm: 'corrupted', claim: pair.corrupted },
]);

console.log(`Scoring ${tasks.length} claims with ${SCORING_MODEL} at temperature ${SCORING_TEMPERATURE}...`);

let done = 0;
let scored;
try {
  scored = await pool(tasks, CONCURRENCY, async (task) => {
    const score = await scoreClaim(task.claim, { key });
    done++;
    if (done % 20 === 0) console.log(`  ${done}/${tasks.length}`);
    return { ...task, score };
  });
} catch (err) {
  if (err instanceof FatalScoringError) {
    console.error(`\nScoring aborted. ${err.message}`);
    console.error('The key is reachable but cannot serve requests. Nothing was written.');
    process.exit(1);
  }
  throw err;
}

const scores = {};
let failures = 0;
for (const { pairId, arm, score } of scored) {
  (scores[pairId] ??= {})[arm] = score;
  if (score === null) failures++;
}

const out = {
  model: SCORING_MODEL,
  temperature: SCORING_TEMPERATURE,
  scoredAt: new Date().toISOString(),
  n: pairs.length,
  failures,
  scores,
};

await writeFile(resolve(DATA_DIR, 'llm-scores.json'), `${JSON.stringify(out, null, 2)}\n`);

const mean = (arm) => {
  const vals = Object.values(scores).map((s) => s[arm]).filter((v) => v !== null);
  return vals.reduce((a, b) => a + b, 0) / vals.length;
};

console.log(`\nfailures        ${failures}`);
console.log(`mean correct    ${mean('correct').toFixed(2)}`);
console.log(`mean corrupted  ${mean('corrupted').toFixed(2)}`);
console.log(`separation      ${Math.abs(mean('correct') - mean('corrupted')).toFixed(2)}`);
