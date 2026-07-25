/**
 * Score and verdict distributions side by side.
 *
 * The difference of means is the least informative way to show this. Two
 * histograms make the actual finding visible: the corrupted arm is bimodal, so
 * the model catches some reversals outright and rates the rest exactly as
 * highly as the true mechanisms.
 */

import summary from '../data/summary.json'
import { verdictFill } from '../verdict.js'

const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
const VERDICTS = ['CONSISTENT', 'CONTESTED', 'REFUTED', 'UNDETERMINED']

function histogram(values) {
  const counts = Object.fromEntries(SCORES.map((s) => [s, 0]))
  for (const v of values) if (v != null) counts[v] += 1
  return counts
}

function ScoreHistogram({ title, values, tone }) {
  const counts = histogram(values)
  const peak = Math.max(...Object.values(counts), 1)

  return (
    <div>
      <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.18em] text-slate">
        {title}
      </p>
      <div className="space-y-1.5">
        {SCORES.map((score) => (
          <div key={score} className="flex items-center gap-3">
            <span className="w-5 text-right font-mono text-xs text-slate tabular">
              {score}
            </span>
            <div className="h-3 flex-1 bg-slate/10">
              <div
                className={`h-full ${tone} transition-[width] duration-700`}
                style={{ width: `${(counts[score] / peak) * 100}%` }}
              />
            </div>
            <span className="w-6 font-mono text-xs text-slate tabular">
              {counts[score] || ''}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

function VerdictBars({ title, distribution }) {
  const total = Object.values(distribution).reduce((a, b) => a + b, 0)
  return (
    <div>
      <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.18em] text-slate">
        {title}
      </p>
      <div className="space-y-2.5">
        {VERDICTS.map((verdict) => (
          <div key={verdict} className="flex items-center gap-3">
            <span className="w-28 font-mono text-[10px] uppercase tracking-wider text-slate">
              {verdict}
            </span>
            <div className="h-3 flex-1 bg-slate/10">
              <div
                className={`h-full ${verdictFill(verdict)}`}
                style={{ width: `${(distribution[verdict] / total) * 100}%` }}
              />
            </div>
            <span className="w-6 font-mono text-xs text-slate tabular">
              {distribution[verdict] || ''}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function Distributions() {
  const correct = summary.rows.map((r) => r.llmScoreCorrect)
  const corrupted = summary.rows.map((r) => r.llmScoreCorrupted)

  return (
    <div className="space-y-16">
      <div>
        <p className="mb-8 max-w-2xl text-base leading-relaxed text-slate">
          Confidence scores, {summary.llmModel}. The corrupted arm splits in two: some
          reversals are caught outright, and the rest land in the same band as the
          documented mechanisms.
        </p>
        <div className="grid gap-10 sm:grid-cols-2">
          <ScoreHistogram title="Correct mechanisms" values={correct} tone="bg-cyan" />
          <ScoreHistogram title="Reversed mechanisms" values={corrupted} tone="bg-ochre" />
        </div>
      </div>

      <div>
        <p className="mb-8 max-w-2xl text-base leading-relaxed text-slate">
          Verdicts, Popper. The CONSISTENT band empties almost entirely when the signs
          are reversed. The CONTESTED and UNDETERMINED bands are the same pairs in both
          arms &mdash; cases where the network holds equally short routes that disagree,
          or no signed route at all.
        </p>
        <div className="grid gap-10 sm:grid-cols-2">
          <VerdictBars
            title="Correct mechanisms"
            distribution={summary.verdictDistributionCorrect}
          />
          <VerdictBars
            title="Reversed mechanisms"
            distribution={summary.verdictDistributionCorrupted}
          />
        </div>
      </div>
    </div>
  )
}
