/**
 * What this does not prove.
 *
 * Naming the weakest link before a reader finds it is worth more than hiding
 * it, and these are the objections a reviewer would raise first.
 */

import outcomes from '../data/outcomes.json'
import summary from '../data/summary.json'

const LIMITS = [
  {
    head: 'It only detects direction errors.',
    body: 'Dosing, toxicity, bioavailability, tissue distribution, and whether the drug reaches the target at all are entirely outside what a sign product can see. A CONSISTENT verdict speaks to one failure mode out of many.',
  },
  {
    head: 'It is only as good as the network underneath it.',
    body: `Verdicts inherit every error in ${summary.networkDatasets.join(', ')}. The defence is not that curated edges are always right, it is that a wrong edge is visible, attributable to its publications, and fixable. A wrong weight inside a model is none of those things.`,
  },
  {
    head: 'It gets one of these fifty wrong.',
    body: `Pioglitazone against type 2 diabetes is REFUTED on the documented arm and CONSISTENT on the reversed one \u2014 exactly backwards. PPAR-gamma transrepression of NF-kB is well described in the literature but is not present in this network as a short signed route, so the only chains available run the other way. It is left in the set because removing an inconvenient case is how a benchmark stops meaning anything.`,
  },
  {
    head: 'Only the shortest chains are counted.',
    body: 'A signalling network is dense enough that by three or four hops almost any gene reaches almost any other, and both an agreeing and a disagreeing route nearly always exist. Enumerating all of them returns CONTESTED for everything and measures connectivity rather than mechanism, so the solver uses minimum-length paths only. This is a real modelling choice and a different one would move these numbers.',
  },
  {
    head: 'Protein complexes are dropped.',
    body: `The source models a complex as a single compound node; ${summary.networkSkippedComplexEdges.toLocaleString()} such edges were excluded rather than guessed at. Mechanisms that route through a complex, AMPK among them, cannot currently be checked.`,
  },
  {
    head: 'The sign-flip is a constructed control.',
    body: 'These are not naturally occurring bad hypotheses. They are deliberately inverted ones, built to isolate a single variable. That makes the comparison clean and also makes it narrow: it says nothing about how either system handles a claim that is vague rather than backwards.',
  },
  {
    head: 'It does not predict whether a drug will work.',
    body: `Measured against thirty real clinical outcomes, the solver scores ${outcomes.verifierAuroc.toFixed(2)} AUROC \u2014 chance \u2014 and returns the same verdict on both arms of every matched pair. The language model scores ${outcomes.llmAuroc.toFixed(2)} on the same set. Trials fail for patient selection, tissue context and pathway redundancy, none of which is a sign error. Mechanistic coherence is a filter to apply before an experiment, not a forecast of its outcome.`,
  },
  {
    head: 'The outcome set is small and partly memorised.',
    body: 'Thirty pairs is few, the failures are famous enough that the model was trained on the papers reporting them, and approved mechanisms are better curated than abandoned ones. Matching on drug controls the curation gap but not the memorisation. Treat that 0.92 as an upper bound on what the model would do with a claim nobody has published yet.',
  },
  {
    head: 'Mechanism notes are not evidence.',
    body: 'The one-line descriptions accompanying each pair are author-supplied context for reading the table. The cited part of this benchmark is the PubMed IDs attached to each network edge, which come from the source curators.',
  },
  {
    head: 'Falsification only.',
    body: 'CONSISTENT means not yet dead. It is the absence of a detected contradiction, never a positive result, and it should be read the way a passing test suite is read.',
  },
]

export default function Limitations() {
  return (
    <div className="grid gap-x-12 gap-y-8 sm:grid-cols-2">
      {LIMITS.map((limit) => (
        <div key={limit.head}>
          <p className="mb-2 text-sm font-medium text-bone">{limit.head}</p>
          <p className="text-sm leading-relaxed text-slate">{limit.body}</p>
        </div>
      ))}
    </div>
  )
}
