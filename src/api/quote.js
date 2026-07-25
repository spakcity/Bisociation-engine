// Does a quoted span actually come from the supplied text?
//
// The drug-to-target sign is the one factor in the product that OmniPath does
// not supply, so it is the one place an unverified number can enter an
// otherwise checkable calculation. This module is the check.
//
// Exact substring matching is wrong here, and not for a theoretical reason: the
// PubChem record for tofacitinib contains the typo "inihibitor", and the model
// silently corrects it when quoting. Rejecting that would withdraw the sign on a
// faithful citation because the source was misspelled.
//
// Fuzzy matching alone is also wrong. A quote that changes "inhibitor" to
// "activator" is one token out of twenty and scores 95% similar, while meaning
// the exact opposite. Provenance and polarity are therefore checked separately:
// spelling may drift, direction may not.

/** Below this a quote establishes nothing; "inhibitor" alone fits any claim. */
const MIN_QUOTE_TOKENS = 4

/** Share of aligned tokens that must match for the span to count as copied. */
const MIN_ALIGNMENT = 0.9

/** Tolerated edit distance between two tokens that should be the same word. */
const TYPO_DISTANCE = 2

const POLARITY_TERMS = [
  ['NEGATIVE', 'inhibitor'],
  ['NEGATIVE', 'inhibits'],
  ['NEGATIVE', 'inhibition'],
  ['NEGATIVE', 'inhibiting'],
  ['NEGATIVE', 'inhibitory'],
  ['NEGATIVE', 'blocker'],
  ['NEGATIVE', 'blocks'],
  ['NEGATIVE', 'blocking'],
  ['NEGATIVE', 'blockade'],
  ['NEGATIVE', 'antagonist'],
  ['NEGATIVE', 'antagonizes'],
  ['NEGATIVE', 'antagonises'],
  ['NEGATIVE', 'suppresses'],
  ['NEGATIVE', 'suppression'],
  ['NEGATIVE', 'degrades'],
  ['NEGATIVE', 'degradation'],
  ['NEGATIVE', 'downregulates'],
  ['POSITIVE', 'activator'],
  ['POSITIVE', 'activates'],
  ['POSITIVE', 'activation'],
  ['POSITIVE', 'activating'],
  ['POSITIVE', 'agonist'],
  ['POSITIVE', 'agonizes'],
  ['POSITIVE', 'agonises'],
  ['POSITIVE', 'stimulates'],
  ['POSITIVE', 'stimulation'],
  ['POSITIVE', 'induces'],
  ['POSITIVE', 'induction'],
  ['POSITIVE', 'potentiates'],
  ['POSITIVE', 'enhances'],
  ['POSITIVE', 'upregulates'],
]

/** Fold away differences that are not the model's doing. */
function normalize(text) {
  return text
    .normalize('NFKD')
    .replace(/[\u2018\u2019\u201B\u2032]/g, "'")
    .replace(/[\u201C\u201D\u2033]/g, '"')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .toLowerCase()
}

/** Words only. Punctuation and section markers are not evidence. */
export function tokenize(text) {
  return normalize(text)
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 0)
}

/** Levenshtein distance, abandoned once it cannot come in under `limit`. */
export function editDistance(a, b, limit = Infinity) {
  if (a === b) return 0
  if (Math.abs(a.length - b.length) > limit) return limit + 1

  let prev = Array.from({ length: b.length + 1 }, (_, j) => j)

  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    let best = i
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost)
      if (row[j] < best) best = row[j]
    }
    if (best > limit) return limit + 1
    prev = row
  }

  return prev[b.length]
}

/** Same word, allowing for a misspelling in either direction. */
function sameWord(a, b) {
  if (a === b) return true
  // A tolerance of two on a four-letter word would merge distinct words.
  const allowed = Math.min(TYPO_DISTANCE, Math.floor(Math.min(a.length, b.length) / 3))
  return allowed > 0 && editDistance(a, b, allowed) <= allowed
}

/** Which polarity classes a run of tokens asserts. */
function polarityClasses(tokens) {
  const found = new Set()
  for (const token of tokens) {
    for (const [cls, term] of POLARITY_TERMS) {
      if (sameWord(token, term)) {
        found.add(cls)
        break
      }
    }
  }
  return found
}

/**
 * Best same-length alignment of `quote` against a window of `context`.
 *
 * Returns the matched share and the window it matched, so the caller can hold
 * the polarity check to the span the quote claims to come from rather than to
 * the whole record, where some other sentence would supply any word at all.
 */
function bestAlignment(quoteTokens, contextTokens) {
  if (quoteTokens.length === 0 || contextTokens.length < quoteTokens.length) {
    return { score: 0, window: [] }
  }

  let best = { score: 0, window: [] }

  for (let i = 0; i + quoteTokens.length <= contextTokens.length; i++) {
    let matches = 0
    for (let j = 0; j < quoteTokens.length; j++) {
      if (sameWord(quoteTokens[j], contextTokens[i + j])) matches++
    }
    const score = matches / quoteTokens.length
    if (score > best.score) {
      best = { score, window: contextTokens.slice(i, i + quoteTokens.length) }
      if (score === 1) break
    }
  }

  return best
}

/**
 * Is this quote a faithful citation of the supplied text?
 *
 * Requires the span to be present up to spelling, and requires any direction it
 * asserts to be asserted by the text it aligned to.
 */
export function quoteSubstantiates(quote, context) {
  const quoteTokens = tokenize(quote ?? '')
  if (quoteTokens.length < MIN_QUOTE_TOKENS) return false

  const { score, window } = bestAlignment(quoteTokens, tokenize(context ?? ''))
  if (score < MIN_ALIGNMENT) return false

  // Spelling may drift between quote and source; direction may not.
  const claimed = polarityClasses(quoteTokens)
  const supported = polarityClasses(window)
  for (const cls of claimed) {
    if (!supported.has(cls)) return false
  }

  return true
}
