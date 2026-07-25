/**
 * One row per evaluation, one column per system, leader in bold, footnote
 * markers on anything that needs a caveat.
 *
 * "Better" is not always the larger number, so each row carries its own
 * direction rather than letting the table assume one.
 */

import summary from '../data/summary.json'

const pct = (x) => `${Math.round(x * 100)}%`
const num = (x, dp = 2) => x.toFixed(dp)

const ROWS = [
  {
    label: 'Reversed mechanisms endorsed',
    detail: `out of ${summary.n}`,
    llm: `${summary.llmEndorsement.endorsed}`,
    verifier: `${summary.verifierEndorsedCorrupted}`,
    winner: 'verifier',
    note: 1,
  },
  {
    label: 'Correct mechanisms retained',
    detail: 'accepted without abstaining',
    llm: pct(1),
    verifier: pct(summary.verifierAccuracyCorrect),
    winner: 'llm',
    note: 2,
  },
  {
    label: 'Arm separation',
    detail: 'AUROC, 0.5 is chance',
    llm: num(summary.llmAuroc, 3),
    verifier: num(summary.verifierAuroc, 3),
    winner: 'verifier',
  },
  {
    label: 'Reproducibility',
    detail: `\u03c3 over ${summary.determinismTrials} identical runs`,
    llm: num(summary.determinismLlmStdDev),
    verifier: num(0),
    winner: 'verifier',
  },
  {
    label: 'Abstention rate',
    detail: 'declined to rule either way',
    llm: pct(0),
    verifier: pct(summary.abstentionRateCorrupted),
    winner: null,
    note: 3,
  },
  {
    label: 'Cites its evidence',
    detail: 'PubMed IDs per decision',
    llm: 'no',
    verifier: 'yes',
    winner: 'verifier',
  },
]

function Cell({ value, isWinner }) {
  return (
    <td
      className={`py-4 pl-6 text-right font-mono text-sm tabular ${
        isWinner ? 'font-bold text-bone' : 'text-slate'
      }`}
    >
      {value}
    </td>
  )
}

export default function ResultsTable() {
  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] border-collapse">
          <thead>
            <tr className="border-b border-slate/35">
              <th className="py-3 text-left font-mono text-[11px] uppercase tracking-[0.18em] font-normal text-slate">
                Evaluation
              </th>
              <th className="py-3 pl-6 text-right font-mono text-[11px] uppercase tracking-[0.18em] font-normal text-slate">
                {summary.llmModel}
              </th>
              <th className="py-3 pl-6 text-right font-mono text-[11px] uppercase tracking-[0.18em] font-normal text-bone">
                Popper
              </th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row.label} className="border-b border-slate/15">
                <td className="py-4 pr-4">
                  <span className="text-sm text-bone">
                    {row.label}
                    {row.note ? (
                      <sup className="ml-1 font-mono text-[10px] text-slate">{row.note}</sup>
                    ) : null}
                  </span>
                  <span className="mt-0.5 block text-xs text-slate">{row.detail}</span>
                </td>
                <Cell value={row.llm} isWinner={row.winner === 'llm'} />
                <Cell value={row.verifier} isWinner={row.winner === 'verifier'} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ol className="mt-8 space-y-2 text-xs leading-relaxed text-slate">
        <li>
          <span className="font-mono">1</span> &mdash; At the highest score threshold that
          still admits all {summary.n} correct mechanisms
          (&ge;&nbsp;{summary.llmEndorsement.threshold}/10). The verifier applies no
          threshold.
        </li>
        <li>
          <span className="font-mono">2</span> &mdash; The model rates everything, so it
          never loses a correct claim. Its {pct(1)} here is the direct cost of the row
          above: rating everything means rejecting nothing.
        </li>
        <li>
          <span className="font-mono">3</span> &mdash; The verifier returns CONTESTED when
          the network contains equally short paths that disagree. That is a refusal to
          rule, not a wrong answer, and it is reported separately rather than folded into
          accuracy.
        </li>
      </ol>
    </div>
  )
}
