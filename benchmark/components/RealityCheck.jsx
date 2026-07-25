/**
 * The second benchmark, where the labels come from clinical outcomes rather
 * than from anything chosen in this repository.
 *
 * The verifier loses this one. Reporting that plainly is the point: it is the
 * only way the first benchmark stays worth believing, and it draws the boundary
 * of what sign consistency can be used for.
 */

import { Fragment } from 'react'

import outcomes from '../data/outcomes.json'
import { verdictColor } from '../verdict.js'

function matchedPairs() {
  const seen = new Set()
  const out = []
  for (const row of outcomes.rows) {
    if (!row.matchedWith || seen.has(row.id)) continue
    const partner = outcomes.rows.find((r) => r.id === row.matchedWith)
    if (!partner) continue
    seen.add(row.id)
    seen.add(partner.id)
    out.push({
      approved: row.outcome === 'APPROVED' ? row : partner,
      failed: row.outcome === 'APPROVED' ? partner : row,
    })
  }
  return out
}

function Stat({ label, llm, verifier, winner }) {
  const tone = (side) =>
    side === winner ? 'text-bone' : 'text-slate'
  return (
    <div className="border-t border-bone/10 py-5">
      <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.18em] text-slate">
        {label}
      </p>
      <div className="flex items-baseline gap-8">
        <div>
          <span className={`font-mono text-2xl tabular ${tone('llm')}`}>{llm}</span>
          <span className="ml-2 font-mono text-[10px] uppercase tracking-wider text-slate">
            model
          </span>
        </div>
        <div>
          <span className={`font-mono text-2xl tabular ${tone('verifier')}`}>
            {verifier}
          </span>
          <span className="ml-2 font-mono text-[10px] uppercase tracking-wider text-slate">
            popper
          </span>
        </div>
      </div>
    </div>
  )
}

export default function RealityCheck() {
  const pairs = matchedPairs()

  return (
    <div className="space-y-14">
      <div className="max-w-2xl space-y-5 text-base leading-relaxed text-slate">
        <p>
          The sign-flip result above has a hole in it: every wrong answer in that set
          was made wrong on purpose, by inverting a field. It shows the solver catches
          reversals. It cannot show the solver picks better experiments, because
          nothing in it was ever tested on a person.
        </p>
        <p>
          So here is the harder question, with labels neither system could influence.{' '}
          {outcomes.nApproved} drug&ndash;indication pairs that reached approval, and{' '}
          {outcomes.nFailed} that went into humans and failed for lack of efficacy.
          Twenty of those rows are matched: the <em className="text-bone/80">same drug</em>{' '}
          against the same target, in one disease where it worked and one where it did
          not. Matching this way holds the confound still &mdash; approved mechanisms are
          better studied and better curated, so an unmatched comparison would mostly
          measure how much literature exists.
        </p>
      </div>

      <div>
        <Stat
          label="AUROC separating approved from failed"
          llm={outcomes.llmAuroc.toFixed(3)}
          verifier={outcomes.verifierAuroc.toFixed(3)}
          winner="llm"
        />
        <Stat
          label="Matched pairs ranked correctly"
          llm={`${outcomes.llmMatched.wins}/${outcomes.llmMatched.total}`}
          verifier={`${outcomes.verifierMatched.wins}/${outcomes.verifierMatched.total}`}
          winner="llm"
        />
      </div>

      <div className="border-l-2 border-oxide/60 pl-6">
        <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-oxide">
          Result
        </p>
        <p className="max-w-2xl text-base leading-relaxed text-bone/85">
          Popper is at chance. It returns the identical verdict on both arms of all ten
          matched pairs, so it ranks none of them &mdash; {outcomes.verifierMatched.wins}
          /{outcomes.verifierMatched.total} is what a coin gets. The language model is
          not at chance; it is good at this.
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[46rem] border-collapse text-left">
          <thead>
            <tr className="border-b border-bone/15">
              <th className="py-3 pr-4 font-mono text-[10px] uppercase tracking-[0.16em] text-slate">
                Drug / target
              </th>
              <th className="py-3 pr-4 font-mono text-[10px] uppercase tracking-[0.16em] text-slate">
                Indication
              </th>
              <th className="py-3 pr-4 font-mono text-[10px] uppercase tracking-[0.16em] text-slate">
                Reality
              </th>
              <th className="py-3 pr-4 text-right font-mono text-[10px] uppercase tracking-[0.16em] text-slate">
                Model
              </th>
              <th className="py-3 font-mono text-[10px] uppercase tracking-[0.16em] text-slate">
                Popper
              </th>
            </tr>
          </thead>
          <tbody>
            {pairs.map(({ approved, failed }) => (
              <Fragment key={approved.id}>
                <tr className="border-b border-bone/5">
                  <td className="py-2.5 pr-4 align-top font-mono text-xs text-bone/80">
                    {approved.drug}
                    <span className="text-slate"> / {approved.target}</span>
                  </td>
                  <td className="py-2.5 pr-4 text-sm text-bone/70">{approved.disease}</td>
                  <td className="py-2.5 pr-4 font-mono text-[10px] uppercase tracking-wider text-cyan">
                    approved
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono text-sm text-bone/70 tabular">
                    {approved.llmScore}
                  </td>
                  <td
                    className={`py-2.5 font-mono text-[10px] uppercase tracking-wider ${verdictColor(approved.verdict)}`}
                  >
                    {approved.verdict}
                  </td>
                </tr>
                <tr className="border-b border-bone/15">
                  <td className="py-2.5 pr-4" />
                  <td className="py-2.5 pr-4 text-sm text-bone/70">{failed.disease}</td>
                  <td className="py-2.5 pr-4 font-mono text-[10px] uppercase tracking-wider text-oxide">
                    failed
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono text-sm text-bone/70 tabular">
                    {failed.llmScore}
                  </td>
                  <td
                    className={`py-2.5 font-mono text-[10px] uppercase tracking-wider ${verdictColor(failed.verdict)}`}
                  >
                    {failed.verdict}
                  </td>
                </tr>
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      <div className="max-w-2xl space-y-5 text-base leading-relaxed text-slate">
        <p>
          <span className="text-bone/85">Why the solver cannot see this.</span> Etanercept
          inhibits TNF, and TNF is elevated in Crohn disease. That arithmetic is correct,
          and the drug still failed. None of these failures are sign errors. They are
          failures of patient selection, tissue context, redundancy in the pathway, or
          effects the graph does not encode. Sign consistency asks whether the arithmetic
          holds, and in every one of these rows it does.
        </p>
        <p>
          <span className="text-bone/85">Why the model can.</span> Two reasons, and only
          one of them is reasoning. It reads stratification straight out of the indication
          &mdash; &ldquo;HER2-negative breast cancer&rdquo; scored 2 against 10 for
          HER2-positive, which is a real inference from a contradiction our claim schema
          has no field to represent. But these are also famous published failures, and the
          model was trained on the papers reporting them. Recall and inference are not
          separable here, and this benchmark cannot tell you which is doing the work.
        </p>
        <p>
          <span className="text-bone/85">What the two results mean together.</span> On
          claims the model has read about, it is strong and the solver adds nothing. On
          claims that are new &mdash; the corrupted mechanisms, which appear in no
          literature &mdash; the model endorses 30 of 50 reversed mechanisms at a
          confidence of 7 or above, and the solver catches 49 of 50. Hypothesis generation
          lives in the second regime. That is the argument for running both, and it is a
          narrower argument than the one this page could have made.
        </p>
      </div>
    </div>
  )
}
