import { describe, expect, it } from 'vitest'
import { offlineDrugEffect } from './offlineClaims'

describe('offlineDrugEffect', () => {
  it('returns the established sign for a tabulated pair', () => {
    expect(offlineDrugEffect('tofacitinib', 'JAK2')).toBe(-1)
    expect(offlineDrugEffect('imatinib', 'ABL1')).toBe(-1)
    expect(offlineDrugEffect('dexamethasone', 'NR3C1')).toBe(1)
    expect(offlineDrugEffect('salbutamol', 'ADRB2')).toBe(1)
  })

  it('ignores case and surrounding whitespace in the drug name', () => {
    expect(offlineDrugEffect('  Tofacitinib ', 'jak2')).toBe(-1)
  })

  it('returns null rather than guessing for an untabulated pair', () => {
    // An untabulated drug must fail to compile and be counted as untested.
    // Inventing a sign here would put a fabricated factor into the product.
    expect(offlineDrugEffect('tofacitinib', 'HMGCR')).toBeNull()
    expect(offlineDrugEffect('some-new-molecule', 'JAK2')).toBeNull()
    expect(offlineDrugEffect(null, 'JAK2')).toBeNull()
    expect(offlineDrugEffect('imatinib', undefined)).toBeNull()
  })

  it('never returns zero, which would be an untestable claim', () => {
    for (const [drug, target] of [
      ['tofacitinib', 'JAK1'],
      ['infliximab', 'TNF'],
      ['atorvastatin', 'HMGCR'],
    ]) {
      expect(offlineDrugEffect(drug, target)).not.toBe(0)
    }
  })
})
