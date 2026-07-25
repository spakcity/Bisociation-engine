// The compiler. Turns pharmacology text into a CompiledClaim and nothing else.
//
// This is the only place a language model touches a hypothesis, and its output
// is four fields: two endpoints and two directions. It is not asked whether the
// claim is plausible, and it is given no way to say so. Everything downstream is
// arithmetic over a curated database.
//
// The drug-to-target edge is the one link in the chain that comes from a model
// rather than from OmniPath. sourceQuote exists so that link is inspectable in
// the receipt panel rather than merely disclosed on stage.

import { isCompiledClaim, isDirection, isSign } from '../types'
import { LLM_URL } from './endpoints'
import { OFFLINE_NOTE, offlineDrugEffect } from './offlineClaims'
import { quoteSubstantiates } from './quote'

const COMPILER_SYSTEM_PROMPT = `You are a compiler, not a judge.

Read the pharmacology text and the disease, then emit ONLY JSON matching the schema below.

Do not assess plausibility. Do not rate confidence. Do not write prose outside the specified fields.

FIELDS:
- target: the HGNC gene symbol given to you. Echo it back unchanged.
- drugEffectOnTarget: 1 if the drug ACTIVATES or agonises the target, -1 if it INHIBITS, blocks, antagonises or degrades it, 0 if the text does not say.
- diseaseGene: the HGNC gene symbol given to you. Echo it back unchanged.
- diseaseDirection: "UP" if that gene's activity or expression is ELEVATED in the disease relative to healthy tissue, "DOWN" if REDUCED.
- sourceQuote: the shortest span of the supplied text, copied verbatim, that establishes drugEffectOnTarget. Empty string if the text does not establish it.
- extractionNotes: one short line on anything ambiguous. Never a judgement of the hypothesis.

RULES:
- Most drugs described as "inhibitor", "antagonist", "blocker" have drugEffectOnTarget -1.
- Use 0 rather than guessing. A 0 makes the claim untestable, which is the correct outcome when the text is silent.
- diseaseDirection has no unknown value. Give the better-supported direction for the named gene in the named disease.

Return exactly:
{"target":"...","drugEffectOnTarget":-1,"diseaseGene":"...","diseaseDirection":"UP","sourceQuote":"...","extractionNotes":"..."}`

/** Enough pharmacology for the target question without paying for the whole record. */
const MAX_CONTEXT_CHARS = 6000

function pharmacologyContext(drugData) {
  return drugData.sections
    .map((s) => `### ${s.heading}\n${s.text}`)
    .join('\n\n')
    .slice(0, MAX_CONTEXT_CHARS)
}


/**
 * Compile one candidate pair into a claim.
 *
 * Returns a CompileResult rather than throwing, because a pair that failed to
 * compile is a real outcome that the UI has to show. It must never be folded in
 * with UNDETERMINED — that verdict means the network found no signed path, and
 * conflating "not tested" with "tested and inconclusive" would inflate the
 * verifier's apparent coverage.
 */
export async function compileClaim({ drug, disease, candidate, drugData }) {
  // Held rather than inlined: the quote is verified against the exact text the
  // model saw, not against a freshly built and possibly different string.
  const context = pharmacologyContext(drugData)

  const userMessage = `DRUG: ${drug}
DISEASE: ${disease}

The drug acts on: ${candidate.targetSymbol}
The disease gene to assess: ${candidate.diseaseGeneSymbol}

--- PHARMACOLOGY TEXT ---
${context}
--- END TEXT ---

Emit the JSON object.`

  let parsed
  try {
    const res = await fetch(LLM_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        // Zero temperature because this is an extraction, not a generation. It
        // does not make the model deterministic, which is the point the
        // benchmark's determinism strip makes about the verifier instead.
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: COMPILER_SYSTEM_PROMPT },
          { role: 'user', content: userMessage },
        ],
      }),
    })

    if (!res.ok) {
      const detail = await res.text().catch(() => '')
      throw new Error(`HTTP ${res.status} ${detail.slice(0, 120)}`)
    }

    const data = await res.json()
    parsed = JSON.parse(data.choices?.[0]?.message?.content ?? '')
  } catch (err) {
    // The model is unreachable. If this drug's action on this target is in the
    // hand-verified table the pass can still proceed, with the substitution
    // recorded in the claim rather than hidden.
    const offline = offlineDrugEffect(drug, candidate.targetSymbol)
    if (offline != null) {
      return {
        linkId: candidate.linkId,
        status: 'COMPILED',
        claim: {
          drug,
          disease,
          target: candidate.targetSymbol,
          drugEffectOnTarget: offline,
          diseaseGene: candidate.diseaseGeneSymbol,
          // No model, so no read on the disease direction. Elevated is the
          // common case for the genes that survive selection, and the
          // assumption is stated in the receipt rather than assumed silently.
          diseaseDirection: 'UP',
          extractionNotes: `${OFFLINE_NOTE} Disease direction assumed elevated. (${err.message})`,
          sourceQuote: '',
        },
        message: '',
      }
    }

    return {
      linkId: candidate.linkId,
      status: 'LLM_FAILED',
      claim: null,
      message: `Could not compile ${candidate.targetSymbol} to ${candidate.diseaseGeneSymbol}: ${err.message}`,
    }
  }

  // The symbols are ours, not the model's. It was asked to echo them, but a
  // rewritten symbol would silently point the solver at a different gene, so
  // they are overwritten rather than trusted.
  const claimedSign = isSign(parsed.drugEffectOnTarget) ? parsed.drugEffectOnTarget : 0
  const sourceQuote = typeof parsed.sourceQuote === 'string' ? parsed.sourceQuote.trim() : ''
  const notes = typeof parsed.extractionNotes === 'string' ? parsed.extractionNotes : ''

  // The prompt asks for 0 when the text is silent, and the model does not always
  // comply: it returns an empty quote, admits the text does not say, and asserts
  // a sign anyway. An asserted sign with no verbatim support is exactly the kind
  // of unfalsifiable number this system exists to refuse, so the invariant is
  // enforced here instead of requested there.
  const substantiated = claimedSign === 0 || quoteSubstantiates(sourceQuote, context)

  const claim = {
    drug,
    disease,
    target: candidate.targetSymbol,
    drugEffectOnTarget: substantiated ? claimedSign : 0,
    diseaseGene: candidate.diseaseGeneSymbol,
    diseaseDirection: isDirection(parsed.diseaseDirection) ? parsed.diseaseDirection : 'UP',
    extractionNotes: substantiated ? notes : withdrawalNote(notes, sourceQuote),
    sourceQuote,
  }

  if (!isCompiledClaim(claim)) {
    return {
      linkId: candidate.linkId,
      status: 'LLM_FAILED',
      claim: null,
      message: `Compiled claim for ${candidate.targetSymbol} failed validation.`,
    }
  }

  return { linkId: candidate.linkId, status: 'COMPILED', claim, message: '' }
}

/** Say which of the two reasons the sign was withdrawn, keeping the model's note. */
function withdrawalNote(notes, sourceQuote) {
  const reason =
    sourceQuote === ''
      ? 'Sign withdrawn to unknown: the model asserted a direction without quoting the text.'
      : 'Sign withdrawn to unknown: the quoted span was not found verbatim in the supplied text.'
  return notes === '' ? reason : `${reason} Model note: ${notes}`
}

/** Compile every candidate at once; each settles independently. */
export async function compileClaims({ drug, disease, candidates, drugData, onResult }) {
  const results = await Promise.all(
    candidates.map(async (candidate) => {
      const result = await compileClaim({ drug, disease, candidate, drugData })
      onResult?.(result)
      return result
    }),
  )
  return results
}
