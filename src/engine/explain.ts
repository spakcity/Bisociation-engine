// One-sentence verdict explanations, generated from counts by template.
//
// Never LLM-written. The whole claim of this project is that the verdict comes
// from arithmetic, so the sentence describing it cannot come from a model —
// otherwise the model is back in the loop through the caption.

import { MAX_EXPLANATION_CHARS, MAX_PATH_DEPTH, type Sign, type Verdict } from '../types'

/** How a net sign reads in prose: which way it pushes the disease gene. */
function directionWord(sign: Sign): string {
  return sign === 1 ? 'up' : 'down'
}

function clamp(sentence: string): string {
  if (sentence.length <= MAX_EXPLANATION_CHARS) return sentence
  return `${sentence.slice(0, MAX_EXPLANATION_CHARS - 1)}\u2026`
}

export interface ExplainInput {
  verdict: Verdict
  target: string
  diseaseGene: string
  consistentCount: number
  refutedCount: number
  undeterminedCount: number
  requiredSign: Sign
  truncated: boolean
  hops: number | null
}

/**
 * The sentence under the sign chain. Reports the count that carried the
 * verdict and the direction the disease demands, because those two numbers are
 * the entire argument.
 */
export function explainVerdict(input: ExplainInput): string {
  const {
    verdict,
    target,
    diseaseGene,
    consistentCount,
    refutedCount,
    undeterminedCount,
    requiredSign,
    truncated,
    hops,
  } = input

  const decisive = consistentCount + refutedCount
  const need = directionWord(requiredSign)
  const wrong = directionWord((requiredSign * -1) as Sign)
  const cap = truncated ? ' (capped)' : ''
  // Naming the hop count keeps the sentence honest about what was counted: the
  // shortest routes, not every route in the network.
  const at = hops == null ? '' : ` at ${hops} hop${hops === 1 ? '' : 's'}`

  if (verdict === 'UNDETERMINED') {
    if (undeterminedCount === 0) {
      return clamp(`No signed path from ${target} to ${diseaseGene} within ${MAX_PATH_DEPTH} steps.`)
    }
    return clamp(`All ${undeterminedCount} paths ${target} to ${diseaseGene} cross an unknown edge.`)
  }

  if (verdict === 'REFUTED') {
    return clamp(`All ${refutedCount} paths${at} predict ${diseaseGene} ${wrong}; disease requires ${need}.${cap}`)
  }

  if (verdict === 'CONSISTENT') {
    return clamp(`All ${consistentCount} paths${at} predict ${diseaseGene} ${need}, as required.${cap}`)
  }

  return clamp(`${consistentCount} of ${decisive} paths${at} predict ${diseaseGene} ${need}, ${refutedCount} ${wrong}.`)
}
