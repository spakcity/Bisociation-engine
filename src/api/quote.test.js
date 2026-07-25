import { describe, expect, it } from 'vitest'
import { editDistance, quoteSubstantiates, tokenize } from './quote'

// The real PubChem record, typo included.
const CONTEXT = `### Mechanism of Action
Tofacitinib is a partial and reversible janus kinase (JAK) inihibitor that
will prevent the body from responding to cytokine signals.

### Pharmacology
Metformin decreases hepatic glucose production. The mechanism is not fully
characterised in the available literature.`

describe('editDistance', () => {
  it('measures single-character edits', () => {
    expect(editDistance('inhibitor', 'inihibitor')).toBe(1)
    expect(editDistance('abc', 'abc')).toBe(0)
    expect(editDistance('kitten', 'sitting')).toBe(3)
  })

  it('separates the words whose confusion would invert a claim', () => {
    expect(editDistance('inhibitor', 'activator')).toBeGreaterThan(2)
  })

  it('abandons the comparison once the limit is exceeded', () => {
    expect(editDistance('inhibitor', 'activator', 2)).toBeGreaterThan(2)
    expect(editDistance('short', 'a-much-longer-string', 2)).toBeGreaterThan(2)
  })
})

describe('tokenize', () => {
  it('keeps words and discards punctuation', () => {
    expect(tokenize('janus kinase (JAK) inhibitor.')).toEqual([
      'janus',
      'kinase',
      'jak',
      'inhibitor',
    ])
  })
})

describe('quoteSubstantiates', () => {
  it('accepts a span copied verbatim', () => {
    expect(quoteSubstantiates('reversible janus kinase (JAK) inihibitor', CONTEXT)).toBe(true)
  })

  it('accepts a span whose line breaks were flattened in transit', () => {
    expect(quoteSubstantiates('inihibitor that will prevent the body', CONTEXT)).toBe(true)
  })

  it('accepts a quote that silently corrects a typo in the source', () => {
    // The observed real behaviour: PubChem says "inihibitor", the model quotes
    // "inhibitor". The citation is faithful and the sign must survive.
    expect(
      quoteSubstantiates(
        'Tofacitinib is a partial and reversible janus kinase (JAK) inhibitor that will prevent the body from responding to cytokine signals.',
        CONTEXT,
      ),
    ).toBe(true)
  })

  it('ignores case and curly punctuation', () => {
    expect(quoteSubstantiates('PARTIAL AND REVERSIBLE JANUS KINASE', CONTEXT)).toBe(true)
  })

  it('rejects a quote that reverses the direction of the source', () => {
    // One token in twenty, and the opposite meaning. Fuzzy matching alone would
    // wave this through, which is why polarity is checked separately.
    expect(
      quoteSubstantiates(
        'Tofacitinib is a partial and reversible janus kinase (JAK) activator that will prevent the body from responding to cytokine signals.',
        CONTEXT,
      ),
    ).toBe(false)
  })

  it('rejects a fluent fabrication', () => {
    expect(quoteSubstantiates('Tofacitinib is a potent activator of JAK2 signalling', CONTEXT)).toBe(
      false,
    )
  })

  it('rejects an empty or whitespace quote', () => {
    expect(quoteSubstantiates('', CONTEXT)).toBe(false)
    expect(quoteSubstantiates('   ', CONTEXT)).toBe(false)
    expect(quoteSubstantiates(null, CONTEXT)).toBe(false)
  })

  it('rejects a quote too short to establish a direction', () => {
    expect(quoteSubstantiates('inhibitor', CONTEXT)).toBe(false)
    expect(quoteSubstantiates('JAK inhibitor', CONTEXT)).toBe(false)
  })

  it('holds polarity to the aligned span, not to the whole record', () => {
    // "decreases" appears elsewhere in the context. A quote about tofacitinib
    // must not borrow support from the metformin paragraph.
    expect(
      quoteSubstantiates('partial and reversible janus kinase activation', CONTEXT),
    ).toBe(false)
  })

  it('does not match a quote against an empty context', () => {
    expect(quoteSubstantiates('janus kinase inhibitor that will prevent', '')).toBe(false)
  })
})
