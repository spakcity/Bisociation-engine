import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { solve } from './solve'
import {
  MAX_EXPLANATION_CHARS,
  MIN_EDGE_REFS,
  type CompiledClaim,
  type SignedNetwork,
} from '../types'

/** Edges default to exactly the evidence floor, so nothing is silently excluded. */
function net(spec: string[]): SignedNetwork {
  const out: SignedNetwork = {}
  for (const entry of spec) {
    const [pair, sign, refs] = entry.split(':')
    const [from, to] = pair.split('>')
    const s = sign === '+' ? 1 : sign === '-' ? -1 : 0
    ;(out[from] ??= []).push([to, s, refs == null ? MIN_EDGE_REFS : Number(refs), '111'])
  }
  return out
}

function claim(over: Partial<CompiledClaim> = {}): CompiledClaim {
  return {
    drug: 'testdrug',
    disease: 'testdisease',
    target: 'A',
    drugEffectOnTarget: -1,
    diseaseGene: 'C',
    diseaseDirection: 'UP',
    ...over,
  }
}

describe('solve', () => {
  it('is CONSISTENT when the product opposes the disease direction', () => {
    // Gene is UP in disease, so therapy must push it DOWN: required = -1.
    // -1 (inhibit A) x +1 x +1 = -1. Agrees.
    const result = solve(claim(), net(['A>B:+', 'B>C:+']))
    expect(result.verdict).toBe('CONSISTENT')
    expect(result.requiredSign).toBe(-1)
    expect(result.consistentCount).toBe(1)
    expect(result.refutedCount).toBe(0)
    expect(result.consistencyFraction).toBe(1)
  })

  it('is REFUTED when the drug effect is inverted', () => {
    // The sign-flip ablation: only drugEffectOnTarget changes.
    const result = solve(claim({ drugEffectOnTarget: 1 }), net(['A>B:+', 'B>C:+']))
    expect(result.verdict).toBe('REFUTED')
    expect(result.refutedCount).toBe(1)
    expect(result.consistencyFraction).toBe(0)
  })

  it('is REFUTED when the disease direction is inverted', () => {
    const result = solve(claim({ diseaseDirection: 'DOWN' }), net(['A>B:+', 'B>C:+']))
    expect(result.verdict).toBe('REFUTED')
    expect(result.requiredSign).toBe(1)
  })

  it('judges only the shortest routes, ignoring longer detours', () => {
    // A reaches C directly and also via B. The two disagree, but the one-hop
    // route is the claim being made, so it decides and the detour is ignored.
    const result = solve(claim(), net(['A>C:+', 'A>B:+', 'B>C:-']))
    expect(result.hops).toBe(1)
    expect(result.totalPathsFound).toBe(1)
    expect(result.verdict).toBe('CONSISTENT')
  })

  it('reports hops as null when nothing is reachable', () => {
    expect(solve(claim(), net(['A>B:+'])).hops).toBeNull()
  })

  it('reports zero hops for a direct hit', () => {
    expect(solve(claim({ target: 'X', diseaseGene: 'X' }), {}).hops).toBe(0)
  })

  it('lets a double negative along the chain change the answer', () => {
    // Inhibiting A, then one inhibiting hop: (-1)(-1) = +1, but the gene is UP
    // in disease so -1 is required. Raising it further is refuted.
    expect(solve(claim(), net(['A>B:-', 'B>C:+'])).verdict).toBe('REFUTED')

    // Add a second inhibition and the product returns to -1, as required.
    expect(solve(claim(), net(['A>B:-', 'B>C:-'])).verdict).toBe('CONSISTENT')
  })

  it('treats an unknown edge as poisoning the whole path', () => {
    const result = solve(claim(), net(['A>B:0', 'B>C:+']))
    expect(result.verdict).toBe('UNDETERMINED')
    expect(result.undeterminedCount).toBe(1)
    expect(result.consistencyFraction).toBeNull()
    expect(result.paths[0].netSign).toBe(0)
  })

  it('is CONTESTED when equal-length paths disagree, and never averages them', () => {
    const result = solve(claim(), net(['A>B:+', 'B>C:+', 'A>D:+', 'D>C:-']))
    expect(result.verdict).toBe('CONTESTED')
    expect(result.consistentCount).toBe(1)
    expect(result.refutedCount).toBe(1)
    expect(result.consistencyFraction).toBe(0.5)
  })

  it('is UNDETERMINED with no paths when the genes are unconnected', () => {
    const result = solve(claim(), net(['A>B:+', 'X>C:+']))
    expect(result.verdict).toBe('UNDETERMINED')
    expect(result.totalPathsFound).toBe(0)
    expect(result.paths).toEqual([])
    expect(result.explanation).toContain('No signed path from A to C')
  })

  it('scores a drug acting directly on the disease gene with no steps', () => {
    const result = solve(claim({ target: 'ABL1', diseaseGene: 'ABL1' }), {})
    expect(result.totalPathsFound).toBe(1)
    expect(result.paths[0].steps).toEqual([])
    expect(result.paths[0].netSign).toBe(-1)
    expect(result.verdict).toBe('CONSISTENT')
  })

  it('reports counts over all paths but retains only the top slice', () => {
    const spec: string[] = []
    for (let i = 0; i < 30; i++) spec.push(`A>M${i}:+`, `M${i}>C:+`)
    const result = solve(claim(), net(spec))
    expect(result.totalPathsFound).toBe(30)
    expect(result.consistentCount).toBe(30)
    expect(result.paths).toHaveLength(20)
  })

  it('ranks retained paths by weakest link', () => {
    const graph = net(['A>B:+:5', 'B>C:+:5', 'A>D:+:99', 'D>C:+:99'])
    const result = solve(claim(), graph)
    expect(result.paths[0].minRefs).toBe(99)
    expect(result.paths[1].minRefs).toBe(5)
  })

  it('keeps every explanation within one line', () => {
    for (const graph of [
      net(['A>B:+', 'B>C:+']),
      net(['A>B:0', 'B>C:+']),
      net(['A>B:+', 'B>C:+', 'A>D:+', 'D>C:-']),
      net(['A>B:+']),
    ]) {
      const { explanation } = solve(claim(), graph)
      expect(explanation.length).toBeLessThanOrEqual(MAX_EXPLANATION_CHARS)
      expect(explanation).not.toContain('\n')
    }
  })

  it('returns identical output on repeated runs', () => {
    const graph = net(['A>B:+', 'B>C:+', 'A>D:-', 'D>C:+', 'B>D:+'])
    const once = JSON.stringify(solve(claim(), graph))
    expect(JSON.stringify(solve(claim(), graph))).toBe(once)
  })
})

describe('solve against the shipped network', () => {
  const real: SignedNetwork = JSON.parse(readFileSync('public/omnipath.json', 'utf8'))

  it('refutes a JAK inhibitor claimed to lower an IL6 that the chain raises', () => {
    // Tofacitinib inhibits JAK2. JAK2 activates STAT3, STAT3 activates IL6.
    // -1 x +1 x +1 = -1, and IL6 is UP in rheumatoid arthritis, so -1 is
    // required. This is the demo's CONSISTENT case.
    const consistent = solve(
      claim({ drug: 'tofacitinib', target: 'JAK2', diseaseGene: 'IL6', diseaseDirection: 'UP', drugEffectOnTarget: -1 }),
      real,
    )
    expect(consistent.totalPathsFound).toBeGreaterThan(0)
    expect(['CONSISTENT', 'CONTESTED']).toContain(consistent.verdict)

    // Flip only the drug's effect and the same chain must turn against it.
    const flipped = solve(
      claim({ drug: 'tofacitinib', target: 'JAK2', diseaseGene: 'IL6', diseaseDirection: 'UP', drugEffectOnTarget: 1 }),
      real,
    )
    expect(flipped.consistentCount).toBe(consistent.refutedCount)
    expect(flipped.refutedCount).toBe(consistent.consistentCount)
  })

  it('finds the dexamethasone chain through NR3C1 to TNF', () => {
    const result = solve(
      claim({ drug: 'dexamethasone', target: 'NR3C1', diseaseGene: 'TNF', diseaseDirection: 'UP', drugEffectOnTarget: 1 }),
      real,
    )
    expect(result.totalPathsFound).toBeGreaterThan(0)
    expect(result.explanation.length).toBeLessThanOrEqual(MAX_EXPLANATION_CHARS)
  })

  it('answers an unreachable pair quickly rather than exhausting the graph', () => {
    const started = Date.now()
    const result = solve(claim({ target: 'JAK2', diseaseGene: 'NONSENSE_GENE' }), real)
    expect(result.verdict).toBe('UNDETERMINED')
    expect(Date.now() - started).toBeLessThan(1000)
  })
})
