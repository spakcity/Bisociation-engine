import { beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'

// The LLM and ClinicalTrials are stubbed; the network, the selection and the
// solver are real. This is the demo's spine with only the model removed.
vi.mock('../api/compile', () => ({
  compileClaim: vi.fn(),
}))
vi.mock('../api/score', () => ({
  scoreConfidence: vi.fn(async () => 8),
}))
vi.mock('../api/trials', () => ({
  fetchTrials: vi.fn(async () => ({ status: 'CLEAR', trials: [] })),
}))

const { compileClaim } = await import('../api/compile')
const { scoreConfidence } = await import('../api/score')
const { runPopperPass } = await import('./pipeline')

const net = JSON.parse(readFileSync('public/omnipath.json', 'utf8'))

const drugNodes = [
  { id: 'd1', label: 'JAK inhibition', category: 'mechanism', description: '', symbol: 'JAK2' },
  { id: 'd2', label: 'anti-inflammatory action', category: 'action', description: '', symbol: null },
]
const diseaseNodes = [
  { id: 'e1', label: 'IL-6 signalling', category: 'gene', description: '', symbol: 'IL6' },
  { id: 'e2', label: 'joint erosion', category: 'symptom', description: '', symbol: null },
]

/** Compiles as an inhibitor of the target, with the disease gene elevated. */
function compilesAsInhibitor(drug, disease, candidate) {
  return {
    linkId: candidate.linkId,
    status: 'COMPILED',
    claim: {
      drug,
      disease,
      target: candidate.targetSymbol,
      drugEffectOnTarget: -1,
      diseaseGene: candidate.diseaseGeneSymbol,
      diseaseDirection: 'UP',
      sourceQuote: 'inhibitor of JAK',
      extractionNotes: '',
    },
    message: '',
  }
}

const base = {
  drug: 'tofacitinib',
  disease: 'rheumatoid arthritis',
  drugNodes,
  diseaseNodes,
  drugData: { sections: [] },
  net,
}

describe('runPopperPass', () => {
  beforeEach(() => {
    vi.mocked(compileClaim).mockReset()
    vi.mocked(scoreConfidence).mockClear()
  })

  it('produces a verdict for the groundable pair and rejects the rest', async () => {
    vi.mocked(compileClaim).mockImplementation(async ({ drug, disease, candidate }) =>
      compilesAsInhibitor(drug, disease, candidate),
    )

    const rejected = []
    const streamed = []
    const result = await runPopperPass({
      ...base,
      onHypothesis: (h) => streamed.push(h),
      onRejected: (r) => rejected.push(r),
    })

    // Only JAK2 -> IL6 has two resolvable ends; the other three pairs involve a
    // node with no symbol.
    expect(result.hypotheses).toHaveLength(1)
    expect(rejected).toHaveLength(3)

    const [h] = result.hypotheses
    expect(h.linkId).toBe('d1-e1')
    expect(h.claim.target).toBe('JAK2')
    expect(h.claim.diseaseGene).toBe('IL6')
    expect(h.tier1.totalPathsFound).toBeGreaterThan(0)

    // The contract requires these to be the same value, always.
    expect(h.finalVerdict).toBe(h.tier1.verdict)

    // Inhibiting a gene whose chain raises an elevated IL6 is the agreeing case.
    expect(['CONSISTENT', 'CONTESTED']).toContain(h.finalVerdict)

    expect(streamed).toHaveLength(1)
    expect(h.tier4.isMock).toBe(true)
  })

  it('reports a verdict before the confidence score exists', async () => {
    vi.mocked(compileClaim).mockImplementation(async ({ drug, disease, candidate }) =>
      compilesAsInhibitor(drug, disease, candidate),
    )

    let confidenceAtVerdictTime
    await runPopperPass({
      ...base,
      onHypothesis: (h) => {
        confidenceAtVerdictTime = h.llmConfidence
      },
    })

    // The verdict must never wait on the model's opinion, or be changed by it.
    expect(confidenceAtVerdictTime).toBeNull()
  })

  it('surfaces a failed compile as rejected rather than as a verdict', async () => {
    vi.mocked(compileClaim).mockImplementation(async ({ candidate }) => ({
      linkId: candidate.linkId,
      status: 'LLM_FAILED',
      claim: null,
      message: 'quota exceeded',
    }))

    const rejected = []
    const result = await runPopperPass({ ...base, onRejected: (r) => rejected.push(r) })

    expect(result.hypotheses).toHaveLength(0)
    // Three unresolvable pairs plus the one that failed to compile.
    expect(rejected).toHaveLength(4)
    expect(rejected.some((r) => r.status === 'LLM_FAILED')).toBe(true)
  })

  it('swaps agreeing and refuting counts when only the drug effect is inverted', async () => {
    // The sign-flip ablation, on the real network. Inverting one factor must
    // move every decisive path to the other column and nowhere else. If it did
    // not, the verdict would not be a function of the arithmetic.
    const run = async (drugEffectOnTarget) => {
      vi.mocked(compileClaim).mockImplementation(async ({ drug, disease, candidate }) => {
        const compiled = compilesAsInhibitor(drug, disease, candidate)
        compiled.claim.drugEffectOnTarget = drugEffectOnTarget
        return compiled
      })
      const { hypotheses } = await runPopperPass(base)
      return hypotheses[0].tier1
    }

    const inhibits = await run(-1)
    const activates = await run(1)

    expect(activates.consistentCount).toBe(inhibits.refutedCount)
    expect(activates.refutedCount).toBe(inhibits.consistentCount)
    expect(activates.undeterminedCount).toBe(inhibits.undeterminedCount)
    expect(activates.hops).toBe(inhibits.hops)
  })

  it('attaches the shared Tier 3 result to the pass', async () => {
    vi.mocked(compileClaim).mockImplementation(async ({ drug, disease, candidate }) =>
      compilesAsInhibitor(drug, disease, candidate),
    )
    const result = await runPopperPass(base)
    expect(result.tier3.status).toBe('CLEAR')
  })
})
