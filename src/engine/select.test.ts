import { describe, expect, it } from 'vitest'
import { DEMO_ALIASES, selectCandidates } from './select'
import { normalizeSymbol, type GraphNode, type SignedNetwork } from '../types'

const net: SignedNetwork = {
  JAK2: [['STAT3', 1, 9, '1'], ['STAT1', 1, 4, '2']],
  STAT3: [['IL6', 1, 7, '3']],
  IL6: [['TNF', 1, 2, '4']],
  TNF: [],
}

function node(id: string, symbol: string | null, label = id): GraphNode {
  return { id, label, category: 'target', description: '', symbol }
}

describe('selectCandidates', () => {
  it('pairs only nodes that resolve against the network', () => {
    const { candidates, rejected } = selectCandidates(
      [node('d1', 'JAK2'), node('d2', 'NOT_A_GENE')],
      [node('e1', 'IL6')],
      net,
    )
    expect(candidates.map((c) => c.linkId)).toEqual(['d1-e1'])
    expect(rejected.map((r) => r.linkId)).toEqual(['d2-e1'])
    expect(rejected[0].status).toBe('UNRESOLVED_TARGET')
  })

  it('distinguishes a missing symbol from one absent in the network', () => {
    const { rejected } = selectCandidates(
      [node('d1', null, 'anti-inflammatory action'), node('d2', 'WNT99')],
      [node('e1', 'IL6')],
      net,
    )
    expect(rejected[0].message).toBe('No drug target gene proposed for "anti-inflammatory action".')
    expect(rejected[1].message).toBe('WNT99 is not in the signed network; no drug target to test.')
  })

  it('blames the disease gene when only that end fails', () => {
    const { rejected } = selectCandidates([node('d1', 'JAK2')], [node('e1', 'ZZZ9')], net)
    expect(rejected[0].status).toBe('UNRESOLVED_DISEASE_GENE')
  })

  it('stores alias keys in the form resolveSymbol looks up', () => {
    // A key with a space or lowercase letter can never match, silently.
    for (const key of Object.keys(DEMO_ALIASES)) {
      expect(key).toBe(normalizeSymbol(key))
    }
  })

  it('resolves through the hand-verified alias map', () => {
    const { candidates } = selectCandidates(
      [node('d1', 'Janus kinase 2')],
      [node('e1', 'interleukin-6')],
      net,
    )
    expect(candidates[0].targetSymbol).toBe('JAK2')
    expect(candidates[0].diseaseGeneSymbol).toBe('IL6')
  })

  it('ranks by the product of out-degrees', () => {
    const { candidates } = selectCandidates(
      [node('d1', 'JAK2'), node('d2', 'IL6')],
      [node('e1', 'STAT3'), node('e2', 'TNF')],
      net,
    )
    // JAK2 has 2 outgoing, IL6 has 1, STAT3 has 1, TNF has 0.
    expect(candidates[0].linkId).toBe('d1-e1')
    expect(candidates[0].rankScore).toBe(2)
    // Anything paired with TNF scores zero and sorts last.
    expect(candidates.at(-1)?.rankScore).toBe(0)
  })

  it('caps the count and reports how many were deferred', () => {
    const drugs = [node('d1', 'JAK2'), node('d2', 'STAT3'), node('d3', 'IL6')]
    const diseases = [node('e1', 'STAT3'), node('e2', 'IL6'), node('e3', 'TNF')]
    const { candidates, deferredCount } = selectCandidates(drugs, diseases, net, 4)
    expect(candidates).toHaveLength(4)
    expect(deferredCount).toBe(5)
  })

  it('is deterministic for equal ranks', () => {
    const drugs = [node('d2', 'STAT3'), node('d1', 'STAT3')]
    const diseases = [node('e1', 'IL6')]
    const first = selectCandidates(drugs, diseases, net).candidates.map((c) => c.linkId)
    expect(selectCandidates(drugs, diseases, net).candidates.map((c) => c.linkId)).toEqual(first)
    expect(first).toEqual(['d1-e1', 'd2-e1'])
  })
})
