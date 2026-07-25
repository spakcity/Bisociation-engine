// Compile, solve, price. The whole Popper pass for one drug-disease graph.
//
// The order matters and is not an implementation detail. Selection happens
// against the network before any model is called, so the LLM is never asked
// about a pair the system could not check anyway. The verdict comes from solve()
// alone; the confidence score is fetched afterwards and only for contrast.

import { compileClaim } from '../api/compile'
import { scoreConfidence } from '../api/score'
import { fetchTrials } from '../api/trials'
import { selectCandidates } from './select'
import { solve } from './solve'
import { estimateTier4 } from './tier4'

/**
 * Run the pass, reporting each hypothesis as it resolves.
 *
 * Streams rather than batching because the graph recolours edge by edge, and a
 * verdict that has been computed should be on screen rather than waiting behind
 * eleven others.
 *
 * @param onHypothesis called with a Hypothesis as soon as its verdict is known
 * @param onRejected   called for cross-pairs that could not be grounded
 */
export async function runPopperPass({
  drug,
  disease,
  drugNodes,
  diseaseNodes,
  drugData,
  net,
  onHypothesis,
  onRejected,
  onScore,
  onTier3,
}) {
  const { candidates, rejected, deferredCount } = selectCandidates(drugNodes, diseaseNodes, net)

  for (const item of rejected) onRejected?.(item)

  // Tier 3 asks about the drug and the disease, not about a particular gene, so
  // one query answers it for every hypothesis in the pass.
  const trialsPromise = fetchTrials(drug, disease)
    .then((tier3) => {
      onTier3?.(tier3)
      return tier3
    })
    .catch(() => ({ status: 'UNAVAILABLE', trials: [] }))

  const hypotheses = await Promise.all(
    candidates.map(async (candidate) => {
      const compiled = await compileClaim({ drug, disease, candidate, drugData })

      if (compiled.status !== 'COMPILED') {
        onRejected?.(compiled)
        return null
      }

      const tier1 = solve(compiled.claim, net)

      const hypothesis = {
        id: compiled.linkId,
        linkId: compiled.linkId,
        claim: compiled.claim,
        // Filled in below. The verdict must not wait on it, and must not change
        // when it arrives.
        llmConfidence: null,
        tier1,
        tier4: estimateTier4(compiled.claim),
        finalVerdict: tier1.verdict,
      }

      onHypothesis?.(hypothesis)

      // Deliberately after the verdict is already on screen.
      scoreConfidence({ drug, disease, claim: compiled.claim }).then((score) => {
        hypothesis.llmConfidence = score
        onScore?.(compiled.linkId, score)
      })

      return hypothesis
    }),
  )

  return {
    hypotheses: hypotheses.filter((h) => h != null),
    tier3: await trialsPromise,
    rejectedCount: rejected.length,
    deferredCount,
  }
}
