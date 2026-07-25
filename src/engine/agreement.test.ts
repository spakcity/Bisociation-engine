import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { solve } from './solve'
import type { CompiledClaim, SignedNetwork, Verdict } from '../types'

/**
 * Agreement with the benchmark's independent solver.
 *
 * The product and the benchmark enumerate paths with separate code and share
 * only the arithmetic in src/types.ts. That is only worth anything if the two
 * actually agree, so these expectations are the figures the benchmark's own
 * reconnaissance produced (scripts/verify-demo-pairs.mjs, shortest-route,
 * minRefs 3, depth<=3). If either implementation drifts, this fails.
 *
 * It doubles as the demo's regression test: these are the verdicts that will
 * appear on stage, pinned.
 */
const net: SignedNetwork = JSON.parse(readFileSync('public/omnipath.json', 'utf8'))

function claim(target: string, effect: -1 | 1, diseaseGene: string): CompiledClaim {
  return {
    drug: 'probe',
    disease: 'probe',
    target,
    drugEffectOnTarget: effect,
    diseaseGene,
    diseaseDirection: 'UP',
  }
}

interface Expected {
  target: string
  effect: -1 | 1
  gene: string
  verdict: Verdict
  hops: number
  paths: number
  consistent: number
  refuted: number
}

const EXPECTED: Expected[] = [
  // Tofacitinib inhibits JAK2.
  { target: 'JAK2', effect: -1, gene: 'STAT3', verdict: 'CONSISTENT', hops: 1, paths: 1, consistent: 1, refuted: 0 },
  { target: 'JAK2', effect: -1, gene: 'TNF', verdict: 'CONTESTED', hops: 2, paths: 6, consistent: 4, refuted: 2 },
  { target: 'JAK2', effect: -1, gene: 'IL6', verdict: 'CONTESTED', hops: 2, paths: 4, consistent: 3, refuted: 1 },
  { target: 'JAK2', effect: -1, gene: 'PTGS2', verdict: 'CONSISTENT', hops: 2, paths: 4, consistent: 4, refuted: 0 },
  { target: 'JAK2', effect: -1, gene: 'NFKB1', verdict: 'CONTESTED', hops: 3, paths: 7, consistent: 4, refuted: 3 },

  // Sirolimus inhibits MTOR. SREBF1 is the interesting one: a clean kill.
  { target: 'MTOR', effect: -1, gene: 'RPS6KB1', verdict: 'CONSISTENT', hops: 1, paths: 1, consistent: 1, refuted: 0 },
  { target: 'MTOR', effect: -1, gene: 'SREBF1', verdict: 'REFUTED', hops: 2, paths: 1, consistent: 0, refuted: 1 },

  // Imatinib inhibits ABL1.
  { target: 'ABL1', effect: -1, gene: 'CCND1', verdict: 'CONTESTED', hops: 2, paths: 11, consistent: 7, refuted: 4 },
  { target: 'ABL1', effect: -1, gene: 'BCL2L1', verdict: 'CONTESTED', hops: 2, paths: 8, consistent: 4, refuted: 4 },
  { target: 'ABL1', effect: -1, gene: 'CRKL', verdict: 'CONSISTENT', hops: 1, paths: 1, consistent: 1, refuted: 0 },

  // Dexamethasone agonises NR3C1. PTGS2 is the second kill.
  { target: 'NR3C1', effect: 1, gene: 'TNF', verdict: 'CONSISTENT', hops: 1, paths: 1, consistent: 1, refuted: 0 },
  { target: 'NR3C1', effect: 1, gene: 'IL6', verdict: 'CONSISTENT', hops: 1, paths: 1, consistent: 1, refuted: 0 },
  { target: 'NR3C1', effect: 1, gene: 'PTGS2', verdict: 'REFUTED', hops: 1, paths: 1, consistent: 0, refuted: 1 },
  { target: 'NR3C1', effect: 1, gene: 'NFKB1', verdict: 'CONTESTED', hops: 2, paths: 3, consistent: 2, refuted: 1 },
]

describe('agreement with the benchmark solver', () => {
  for (const e of EXPECTED) {
    it(`${e.target} to ${e.gene} is ${e.verdict} at ${e.hops} hop(s)`, () => {
      const result = solve(claim(e.target, e.effect, e.gene), net)
      expect(result.verdict).toBe(e.verdict)
      expect(result.hops).toBe(e.hops)
      expect(result.totalPathsFound).toBe(e.paths)
      expect(result.consistentCount).toBe(e.consistent)
      expect(result.refutedCount).toBe(e.refuted)
      expect(result.truncated).toBe(false)
    })
  }

  it('reaches all four verdicts across the demo pairs', () => {
    const seen = new Set(
      EXPECTED.map((e) => solve(claim(e.target, e.effect, e.gene), net).verdict),
    )
    expect(seen).toContain('CONSISTENT')
    expect(seen).toContain('CONTESTED')
    expect(seen).toContain('REFUTED')
  })

  it('never truncates under shortest-route enumeration', () => {
    // The old rule hit the 200-path cap on every pair, which made the
    // consistency fraction an artifact of enumeration order.
    for (const e of EXPECTED) {
      expect(solve(claim(e.target, e.effect, e.gene), net).totalPathsFound).toBeLessThan(50)
    }
  })
})
