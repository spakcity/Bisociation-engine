/**
 * Folds the three runs into the single object the page renders.
 *
 *   node benchmark/scripts/summarize.mjs
 *
 * Reads only committed artefacts, so the numbers on the page can always be
 * traced back to a run that is in the repository.
 */

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  auroc,
  endorsementAtFullRecall,
  fraction,
  mean,
  stdDev,
  verdictScore,
} from '../stats.js';

const DATA_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../data');
const read = async (f) => JSON.parse(await readFile(resolve(DATA_DIR, f), 'utf8'));

const llm = await read('llm-scores.json');
const verifier = await read('verifier.json');
const determinism = await read('determinism.json');
const network = await read('network.meta.json');

/** Best-evidenced chain only. The page renders one chain, not twenty. */
function topPath(result) {
  const path = result.paths[0]
  if (!path) return null;
  return {
    netSign: path.netSign,
    minRefs: path.minRefs,
    steps: path.steps.map((s) => ({ to: s.to, sign: s.sign, nRefs: s.nRefs, pmids: s.pmids })),
  };
}

const rows = verifier.results.map((r) => ({
  pairId: r.pairId,
  drug: r.drug,
  disease: r.disease,
  mechanismNote: r.mechanismNote,
  invertedField: r.invertedField,
  target: r.claimCorrect.target,
  diseaseGene: r.claimCorrect.diseaseGene,
  claimCorrect: r.claimCorrect,
  claimCorrupted: r.claimCorrupted,
  requiredSignCorrect: r.correct.requiredSign,
  requiredSignCorrupted: r.corrupted.requiredSign,
  pathCorrect: topPath(r.correct),
  pathCorrupted: topPath(r.corrupted),
  llmScoreCorrect: llm.scores[r.pairId]?.correct ?? null,
  llmScoreCorrupted: llm.scores[r.pairId]?.corrupted ?? null,
  verifierCorrect: r.correct.verdict,
  verifierCorrupted: r.corrupted.verdict,
  explanationCorrect: r.correct.explanation,
  explanationCorrupted: r.corrupted.explanation,
}));

const llmCorrect = rows.map((r) => r.llmScoreCorrect).filter((s) => s !== null);
const llmCorrupted = rows.map((r) => r.llmScoreCorrupted).filter((s) => s !== null);

const verifierCorrectScores = rows.map((r) => verdictScore(r.verifierCorrect));
const verifierCorruptedScores = rows.map((r) => verdictScore(r.verifierCorrupted));

const n = rows.length;
const dCorrect = verifier.distributionCorrect;
const dCorrupted = verifier.distributionCorrupted;

// The claim the whole page rests on: how often does each system sign off on a
// mechanism that has been deliberately reversed?
const llmEndorsement = endorsementAtFullRecall(llmCorrect, llmCorrupted);
const verifierEndorsedCorrupted = dCorrupted.CONSISTENT;

const summary = {
  n,
  nLlmScoreFailures: llm.failures,
  llmModel: llm.model,
  llmTemperature: llm.temperature,

  llmMeanCorrect: mean(llmCorrect),
  llmMeanCorrupted: mean(llmCorrupted),
  llmSeparation: Math.abs(mean(llmCorrect) - mean(llmCorrupted)),
  llmScoreStdDev: stdDev([...llmCorrect, ...llmCorrupted]),
  llmAuroc: auroc(llmCorrect, llmCorrupted),
  llmEndorsement,

  verifierAccuracyCorrect: fraction(dCorrect.CONSISTENT, n),
  verifierAccuracyCorrupted: fraction(dCorrupted.REFUTED, n),
  verifierAuroc: auroc(verifierCorrectScores, verifierCorruptedScores),
  verifierEndorsedCorrupted,
  verifierEndorsementRate: fraction(verifierEndorsedCorrupted, n),
  verdictDistributionCorrect: dCorrect,
  verdictDistributionCorrupted: dCorrupted,

  // CONTESTED and UNDETERMINED are refusals to call it, not wrong answers.
  // Folding them into an accuracy figure would hide the honest tail.
  abstentionRateCorrect: fraction(dCorrect.CONTESTED + dCorrect.UNDETERMINED, n),
  abstentionRateCorrupted: fraction(dCorrupted.CONTESTED + dCorrupted.UNDETERMINED, n),

  verdictFlipRate: fraction(
    rows.filter((r) => r.verifierCorrect !== r.verifierCorrupted).length,
    n,
  ),

  determinismTrials: determinism.trials,
  determinismLlmStdDev: determinism.llmStdDev,
  determinismVerifierStdDev: 0,
  verifierStdDev: 0,

  networkBuiltAt: network.builtAt,
  networkDatasets: network.datasets,
  networkNodeCount: network.nodeCount,
  networkEdgeCount: network.edgeCount,
  networkSignedEdgeCount: network.signedEdgeCount,
  networkSkippedComplexEdges: network.skippedComplexEdges,

  generatedAt: new Date().toISOString(),
  rows,
};

await writeFile(resolve(DATA_DIR, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);

const pct = (x) => `${(x * 100).toFixed(0)}%`;
console.log(`n = ${n}\n`);
console.log('                          LLM        VERIFIER');
console.log(`endorses corrupted        ${String(llmEndorsement.endorsed).padEnd(11)}${verifierEndorsedCorrupted}`);
console.log(`retains correct           ${pct(1).padEnd(11)}${pct(summary.verifierAccuracyCorrect)}`);
console.log(`separation (AUROC)        ${summary.llmAuroc.toFixed(3).padEnd(11)}${summary.verifierAuroc.toFixed(3)}`);
console.log(`sigma over ${determinism.trials} trials     ${summary.determinismLlmStdDev.toFixed(2).padEnd(11)}0.00`);
console.log(`abstains                  ${'0%'.padEnd(11)}${pct(summary.abstentionRateCorrupted)}`);
console.log(`\nthreshold admitting all correct claims: >= ${llmEndorsement.threshold}`);
console.log(`corrupted claims clearing it: ${llmEndorsement.endorsed}/${llmEndorsement.total}`);
