// The old signal, preserved for contrast.
//
// This is what the Bisociation Engine shipped with: ask gpt-4o-mini how
// plausible a repurposing claim is, take the number, colour the edge. It is kept
// because the argument on stage is a comparison, and a comparison needs both
// sides. It never reaches a verdict.
//
// A failed score returns null, never a default. The benchmark averages these
// numbers, and a fabricated mid-range 5 standing in for a failed call would move
// the mean towards exactly the "no separation" result the experiment is looking
// for — inventing the finding instead of measuring it.

import { LLM_URL } from './endpoints'

const SCORER_SYSTEM_PROMPT = `You are a drug repurposing expert. Rate how plausible each proposed drug-disease mechanism is, based on known biology.

Return ONLY JSON: {"confidence": <integer 1-10>} where 10 is highly plausible.`

/** Matches the temperature the product's original hypothesis call used, so the comparison is not rigged. */
export const SCORER_TEMPERATURE = 0.5

/**
 * @returns {Promise<number|null>} 1-10, or null when no usable number came back.
 */
export async function scoreConfidence({ drug, disease, claim }) {
  const direction = claim.drugEffectOnTarget === -1 ? 'inhibits' : 'activates'
  const userMessage = `Drug: ${drug}
Disease: ${disease}
Proposed mechanism: ${drug} ${direction} ${claim.target}, which acts on ${claim.diseaseGene}, and ${claim.diseaseGene} is ${claim.diseaseDirection} in ${disease}.

How plausible is this as a repurposing hypothesis?`

  try {
    const res = await fetch(LLM_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: SCORER_TEMPERATURE,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SCORER_SYSTEM_PROMPT },
          { role: 'user', content: userMessage },
        ],
      }),
    })

    if (!res.ok) return null

    const data = await res.json()
    const parsed = JSON.parse(data.choices?.[0]?.message?.content ?? '')
    return clampScore(parsed.confidence)
  } catch {
    return null
  }
}

/** Out-of-range or non-numeric is a failed score, not a score to be salvaged. */
export function clampScore(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return null
  const rounded = Math.round(n)
  if (rounded < 1 || rounded > 10) return null
  return rounded
}
