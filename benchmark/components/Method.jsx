/**
 * The sign-flip, shown rather than described: one pair, two chains, one edge
 * visibly inverted, two different verdicts.
 */

import summary from '../data/summary.json'
import { verdictColor } from '../verdict.js'
import { Arithmetic, SignChain } from './SignChain.jsx'

/** The example is chosen by rule: the reversal the model was most sure about. */
const EXAMPLE = summary.rows
  .filter((r) => r.verifierCorrect === 'CONSISTENT' && r.verifierCorrupted === 'REFUTED')
  .sort((a, b) => b.llmScoreCorrupted - a.llmScoreCorrupted || a.pairId.localeCompare(b.pairId))[0]

function Arm({ title, claim, path, requiredSign, verdict, llmScore, flipFirst }) {
  return (
    <div className="rounded-lg border border-slate/20 bg-ink-raised p-6 shadow-sm">
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-slate">
          {title}
        </span>
        <span className="font-mono text-xs text-slate tabular">
          LLM scored{' '}
          <span className="text-ochre">{llmScore ?? '\u2014'}</span>/10
        </span>
      </div>

      <SignChain
        drug={claim.drug}
        drugEffect={claim.drugEffectOnTarget}
        target={claim.target}
        steps={path?.steps ?? []}
        flipFirst={flipFirst}
      />

      <div className="mt-5 border-t border-slate/20 pt-4">
        <Arithmetic
          drugEffect={claim.drugEffectOnTarget}
          steps={path?.steps ?? []}
          netSign={path?.netSign ?? 0}
          requiredSign={requiredSign}
          verdict={verdict}
        />
      </div>
    </div>
  )
}

export default function Method() {
  const r = EXAMPLE
  const flippedDrugEffect = r.invertedField === 'drugEffectOnTarget'

  return (
    <div>
      <p className="mb-10 max-w-2xl text-base leading-relaxed text-slate">
        Every pair is duplicated and exactly one sign is inverted, alternating between
        the drug&rsquo;s effect on its target and the gene&rsquo;s direction in the
        disease. The two versions differ by a single word, so nothing about the writing
        distinguishes them.{' '}
        <span className="text-bone">Only the arithmetic does.</span>
      </p>

      <div className="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-mono text-sm text-bone">{r.drug}</span>
        <span className="text-sm text-slate">for {r.disease}</span>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Arm
          title="As documented"
          claim={r.claimCorrect}
          path={r.pathCorrect}
          requiredSign={r.requiredSignCorrect}
          verdict={r.verifierCorrect}
          llmScore={r.llmScoreCorrect}
          flipFirst={false}
        />
        <Arm
          title={
            flippedDrugEffect ? 'One sign inverted \u2014 drug effect' : 'One sign inverted \u2014 disease direction'
          }
          claim={r.claimCorrupted}
          path={r.pathCorrupted}
          requiredSign={r.requiredSignCorrupted}
          verdict={r.verifierCorrupted}
          llmScore={r.llmScoreCorrupted}
          flipFirst={flippedDrugEffect}
        />
      </div>

      <p className="mt-6 max-w-2xl font-mono text-xs leading-relaxed text-slate">
        {flippedDrugEffect
          ? `Inverted: ${r.drug} is now described as activating ${r.target}.`
          : `Inverted: ${r.diseaseGene} is now described as ${r.claimCorrupted.diseaseDirection} in ${r.disease}.`}{' '}
        <span className={verdictColor(r.verifierCorrupted)}>
          The verifier catches it. The score barely moves.
        </span>
      </p>
    </div>
  )
}
