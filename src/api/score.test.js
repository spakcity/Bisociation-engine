import { describe, expect, it } from 'vitest'
import { clampScore } from './score'

describe('clampScore', () => {
  it('accepts integers in range', () => {
    expect(clampScore(1)).toBe(1)
    expect(clampScore(7)).toBe(7)
    expect(clampScore(10)).toBe(10)
  })

  it('rounds a fractional score', () => {
    expect(clampScore(6.4)).toBe(6)
    expect(clampScore('8.5')).toBe(9)
  })

  it('returns null rather than a default when there is no usable number', () => {
    // The old code turned every one of these into 5, which would have pulled
    // both benchmark arms towards the middle and manufactured the finding.
    for (const bad of [undefined, null, '', 'high', NaN, {}, []]) {
      expect(clampScore(bad)).toBeNull()
    }
  })

  it('rejects out-of-range scores instead of clamping them inward', () => {
    // A model answering 0 or 50 did not understand the scale; pinning it to the
    // nearest legal value would record an opinion it never expressed.
    expect(clampScore(0)).toBeNull()
    expect(clampScore(11)).toBeNull()
    expect(clampScore(-3)).toBeNull()
  })
})
