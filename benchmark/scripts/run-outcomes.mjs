/**
 * Scores the reality-labelled pairs with both systems.
 *
 *   node --env-file=.env benchmark/scripts/run-outcomes.mjs
 *
 * Question: does either system's judgement predict what actually happened in
 * humans? The matched analysis is the one that counts. Within each pair of
 * indications for the same drug, the target and its network neighbourhood are
 * identical, so anything that separates them is about the claim rather than
 * about how well studied the drug is.
 */

import { readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { OUTCOME_PAIRS, toClaim } from '../outcomes.js'
import { FatalScoringError, apiKey, pool, scoreClaim } from '../openai.js'
import { SCORING_MODEL, SCORING_TEMPERATURE } from '../prompt.js'
import { solve } from '../solve.js'
import { auroc, verdictScore } from '../stats.js'

const DATA_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../data')

const net = JSON.parse(await readFile(resolve(DATA_DIR, 'network.json'), 'utf8'))

let scores
try {
  const key = apiKey()
  scores = await pool(OUTCOME_PAIRS, 8, (pair) => scoreClaim(toClaim(pair), { key }))
} catch (err) {
  if (err instanceof FatalScoringError) {
    console.error(`Aborted. ${err.message}`)
    process.exit(1)
  }
  throw err
}

const rows = OUTCOME_PAIRS.map((pair, i) => {
  const tier1 = solve(toClaim(pair), net)
  return {
    ...pair,
    llmScore: scores[i],
    verdict: tier1.verdict,
    explanation: tier1.explanation,
    pathCount: tier1.totalPathsFound,
  }
})

const approved = rows.filter((r) => r.outcome === 'APPROVED')
const failed = rows.filter((r) => r.outcome === 'FAILED')

/**
 * Within a matched pair, did the system rate the indication that worked above
 * the one that did not? Ties count a half, because a system that cannot tell
 * them apart has not chosen correctly.
 */
function matchedWins(valueOf) {
  const seen = new Set()
  let wins = 0
  let total = 0
  for (const row of rows) {
    if (!row.matchedWith || seen.has(row.id)) continue
    const partner = rows.find((r) => r.id === row.matchedWith)
    if (!partner) continue
    seen.add(row.id)
    seen.add(partner.id)
    const win = row.outcome === 'APPROVED' ? row : partner
    const lose = row.outcome === 'APPROVED' ? partner : row
    const a = valueOf(win)
    const b = valueOf(lose)
    total += 1
    if (a > b) wins += 1
    else if (a === b) wins += 0.5
  }
  return { wins, total, rate: total === 0 ? Number.NaN : wins / total }
}

const llmMatched = matchedWins((r) => r.llmScore ?? -1)
const verifierMatched = matchedWins((r) => verdictScore(r.verdict))

const out = {
  ranAt: new Date().toISOString(),
  model: SCORING_MODEL,
  temperature: SCORING_TEMPERATURE,
  n: rows.length,
  nApproved: approved.length,
  nFailed: failed.length,
  nMatchedPairs: llmMatched.total,

  llmAuroc: auroc(
    approved.map((r) => r.llmScore).filter((s) => s !== null),
    failed.map((r) => r.llmScore).filter((s) => s !== null),
  ),
  verifierAuroc: auroc(
    approved.map((r) => verdictScore(r.verdict)),
    failed.map((r) => verdictScore(r.verdict)),
  ),
  llmMatched,
  verifierMatched,

  // How often does each system simply say yes, regardless of what happened?
  verifierConsistentOnApproved: approved.filter((r) => r.verdict === 'CONSISTENT').length,
  verifierConsistentOnFailed: failed.filter((r) => r.verdict === 'CONSISTENT').length,

  rows,
}

await writeFile(resolve(DATA_DIR, 'outcomes.json'), `${JSON.stringify(out, null, 2)}\n`)

const f = (x) => (Number.isNaN(x) ? 'n/a' : x.toFixed(3))
console.log(`n = ${rows.length} (${approved.length} approved, ${failed.length} failed)\n`)
console.log('                                   LLM      VERIFIER')
console.log(`AUROC vs real outcome              ${f(out.llmAuroc)}    ${f(out.verifierAuroc)}`)
console.log(`matched pairs called correctly     ${llmMatched.wins}/${llmMatched.total}      ${verifierMatched.wins}/${verifierMatched.total}`)
console.log(`\nverifier said CONSISTENT to ${out.verifierConsistentOnApproved}/${approved.length} approved and ${out.verifierConsistentOnFailed}/${failed.length} failed`)
