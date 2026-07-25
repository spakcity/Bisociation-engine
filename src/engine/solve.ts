// The verifier. Turns a CompiledClaim into a Tier1Result.
//
// Pure by construction: no fetch, no LLM, no Date, no Math.random. The same
// claim against the same network yields byte-identical output forever, which is
// the property the benchmark's determinism strip measures.
//
// This file enumerates and counts. It does not define what a sign product
// means — multiplySigns, classifyNetSign and verdictFromCounts all come from
// src/types.ts, so the product and the benchmark cannot drift on the one
// question that matters.

import {
  MAX_PATHS_RETAINED,
  classifyNetSign,
  consistencyFraction,
  multiplySigns,
  requiredSign,
  verdictFromCounts,
  type CompiledClaim,
  type PathStep,
  type Sign,
  type SignedNetwork,
  type SignedPath,
  type Tier1Result,
} from '../types'
import { explainVerdict } from './explain'
import { enumerateShortestPaths } from './paths'

/**
 * The drug's own effect on its target is the first factor in every product.
 * A zero-step path — the drug acting directly on the disease gene — therefore
 * still has a sign, and can still be refuted.
 */
function scorePath(steps: PathStep[], drugEffectOnTarget: Sign, required: Sign): SignedPath {
  const netSign = multiplySigns([drugEffectOnTarget, ...steps.map((s) => s.sign)])
  return {
    steps,
    netSign,
    status: classifyNetSign(netSign, required),
    minRefs: steps.length === 0 ? 0 : Math.min(...steps.map((s) => s.nRefs)),
  }
}

export function solve(claim: CompiledClaim, net: SignedNetwork): Tier1Result {
  const required = requiredSign(claim.diseaseDirection)

  // Shortest routes only. See enumerateShortestPaths for why: counting every
  // route up to the depth limit made almost every claim CONTESTED regardless of
  // its merit, which is a verdict that decides nothing.
  const {
    paths: rawPaths,
    truncated,
    hops,
  } = enumerateShortestPaths(net, claim.target, claim.diseaseGene)

  const scored = rawPaths.map((steps) => scorePath(steps, claim.drugEffectOnTarget, required))

  let consistentCount = 0
  let refutedCount = 0
  let undeterminedCount = 0
  for (const path of scored) {
    if (path.status === 'CONSISTENT') consistentCount++
    else if (path.status === 'REFUTED') refutedCount++
    else undeterminedCount++
  }

  const verdict = verdictFromCounts(consistentCount, refutedCount)

  // Ranked by weakest link, because a chain is only as citable as its thinnest
  // edge. Shorter paths break ties: fewer hops is a less speculative claim.
  const paths = scored
    .slice()
    .sort((a, b) => b.minRefs - a.minRefs || a.steps.length - b.steps.length)
    .slice(0, MAX_PATHS_RETAINED)

  return {
    verdict,
    requiredSign: required,
    hops,
    consistencyFraction: consistencyFraction(consistentCount, refutedCount),
    consistentCount,
    refutedCount,
    undeterminedCount,
    totalPathsFound: scored.length,
    truncated,
    paths,
    explanation: explainVerdict({
      verdict,
      target: claim.target,
      diseaseGene: claim.diseaseGene,
      consistentCount,
      refutedCount,
      undeterminedCount,
      requiredSign: required,
      truncated,
      hops,
    }),
  }
}
