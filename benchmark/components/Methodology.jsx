/**
 * Exact run conditions. Anything a reader would need to reproduce or dispute
 * the numbers above belongs here rather than in prose.
 */

import summary from '../data/summary.json'

const date = (iso) => new Date(iso).toISOString().slice(0, 10)

export default function Methodology() {
  const facts = [
    ['Pairs', `${summary.n} documented drug-disease mechanisms, each with one sign-inverted twin`],
    ['Claims scored', `${summary.n * 2} (${summary.n} correct, ${summary.n} corrupted)`],
    ['Inversions', `${summary.n / 2} on drug effect, ${summary.n / 2} on disease direction, alternating by position`],
    ['Scoring model', `${summary.llmModel}, temperature ${summary.llmTemperature}, single trial per claim`],
    ['Temperature parity', 'Matches the temperature the product uses to score hypotheses'],
    ['Scoring failures', `${summary.nLlmScoreFailures} of ${summary.n * 2}; failures are excluded, never defaulted to a mid-range score`],
    ['Determinism trials', `${summary.determinismTrials} repeats of one claim through each system`],
    ['Path depth', 'Minimum-length signed paths only, searched to a maximum of 4 hops'],
    ['Path cap', '200 enumerated, top 20 retained by weakest-link reference count'],
    ['Network', `${summary.networkDatasets.join(', ')}, human only`],
    ['Network size', `${summary.networkNodeCount.toLocaleString()} genes, ${summary.networkEdgeCount.toLocaleString()} directed edges, ${summary.networkSignedEdgeCount.toLocaleString()} signed`],
    ['Excluded', `${summary.networkSkippedComplexEdges.toLocaleString()} edges with a protein-complex endpoint`],
    ['Reference counts', 'PubMed IDs deduplicated across curating sources before counting'],
    ['Network built', date(summary.networkBuiltAt)],
    ['Run generated', date(summary.generatedAt)],
  ]

  return (
    <div>
      <dl className="grid gap-x-10 gap-y-4 sm:grid-cols-[13rem_1fr]">
        {facts.map(([term, value]) => (
          <div key={term} className="contents">
            <dt className="font-mono text-[11px] uppercase tracking-[0.14em] text-slate">
              {term}
            </dt>
            <dd className="mb-2 text-sm leading-relaxed text-bone sm:mb-0">{value}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-12 max-w-2xl text-sm leading-relaxed text-slate">
        Every figure on this page is computed from three committed run artefacts by a
        single script. Nothing is typed in by hand, and rerunning the verifier reproduces
        its numbers exactly; rerunning the scorer will not, which is itself one of the
        results.
      </p>
    </div>
  )
}
