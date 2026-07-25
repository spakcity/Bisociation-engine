import { useEffect, useState } from 'react'
import SignChain from './SignChain'
import { VERDICT_TEXT_CLASS } from '../ui/verdict'

/**
 * Why an edge is the colour it is.
 *
 * Replaces the old hypothesis modal, which showed a paragraph of model prose and
 * a score out of ten. Nothing here is prose from a model: the chain is database
 * edges, the arithmetic is multiplication, and the PMIDs are real papers you can
 * open. The one model-authored field is the drug-to-target sign, and it is
 * quarantined in the Audit section with the text it was extracted from.
 */
export default function ReceiptPanel({ hypothesis, compileFailure, onClose }) {
  const open = hypothesis != null || compileFailure != null

  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <>
      <div
        className="fixed inset-0 z-30 bg-bone/20"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className="fixed top-0 right-0 z-40 flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-slate/20 bg-ink-raised p-6 shadow-xl sm:p-8"
        role="dialog"
        aria-label="Verdict receipt"
      >
        <div className="mb-6 flex items-start justify-between gap-4">
          <h2 className="font-mono text-xs tracking-widest text-slate uppercase">Receipt</h2>
          <button
            onClick={onClose}
            className="rounded px-2 py-1 text-slate transition hover:text-bone"
            aria-label="Close receipt"
          >
            &#10005;
          </button>
        </div>

        {compileFailure != null ? (
          <CompileFailure failure={compileFailure} />
        ) : (
          <Verdict hypothesis={hypothesis} />
        )}
      </aside>
    </>
  )
}

/**
 * A pair that never compiled is not a verdict. Saying so plainly keeps
 * "we could not test this" from being read as "we tested it and found nothing".
 */
function CompileFailure({ failure }) {
  return (
    <div>
      <p className="font-display text-3xl text-slate">Not compiled</p>
      <p className="mt-4 text-sm text-bone">{failure.message}</p>
      <p className="mt-6 font-mono text-xs text-slate">
        Status {failure.status}. No verdict was produced, and this edge is counted
        separately from the ones the network could not resolve a path for.
      </p>
    </div>
  )
}

function Verdict({ hypothesis }) {
  const { claim, tier1, tier4, llmConfidence, finalVerdict } = hypothesis
  const best = tier1.paths[0]

  return (
    <div className="space-y-8">
      <div>
        <p className={`font-display text-4xl ${VERDICT_TEXT_CLASS[finalVerdict]}`}>
          {finalVerdict}
        </p>
        <p className="mt-2 font-mono text-xs text-slate">{tier1.explanation}</p>
      </div>

      {best != null && (
        <SignChain
          key={hypothesis.linkId}
          claim={claim}
          path={best}
          verdict={finalVerdict}
          requiredSign={tier1.requiredSign}
        />
      )}

      <Counts tier1={tier1} />

      {best != null && best.steps.length > 0 && <Evidence steps={best.steps} />}

      <Contrast llmConfidence={llmConfidence} verdict={finalVerdict} />

      <Tier4 estimate={tier4} />

      <Audit claim={claim} tier1={tier1} />
    </div>
  )
}

function Counts({ tier1 }) {
  const rows = [
    ['consistent', tier1.consistentCount, 'text-cyan'],
    ['refuted', tier1.refutedCount, 'text-oxide'],
    ['undetermined', tier1.undeterminedCount, 'text-slate'],
  ]
  return (
    <div>
      <h3 className="font-mono text-xs tracking-widest text-slate uppercase">
        Paths
        {tier1.hops != null && (
          <span className="ml-2 normal-case tracking-normal">
            shortest route {tier1.hops} hop{tier1.hops === 1 ? '' : 's'}
          </span>
        )}
      </h3>
      <div className="mt-3 space-y-1 font-mono text-sm tabular">
        {rows.map(([label, count, tone]) => (
          <div key={label} className="flex justify-between border-b border-slate/15 pb-1">
            <span className={tone}>{label}</span>
            <span className="text-bone">{count}</span>
          </div>
        ))}
        <div className="flex justify-between pt-1 text-slate">
          <span>shortest routes judged</span>
          <span>
            {tier1.totalPathsFound}
            {tier1.truncated ? ' (capped)' : ''}
          </span>
        </div>
      </div>
    </div>
  )
}

/** Every hop, with its papers. The claim is only as good as these. */
function Evidence({ steps }) {
  return (
    <div>
      <h3 className="font-mono text-xs tracking-widest text-slate uppercase">Evidence</h3>
      <ul className="mt-3 space-y-2 font-mono text-xs">
        {steps.map((step) => (
          <li key={`${step.from}-${step.to}`} className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-bone">
              {step.from} &#8594; {step.to}
            </span>
            <span className="text-slate">{step.nRefs} refs</span>
            {step.pmids.map((pmid) => (
              <a
                key={pmid}
                href={`https://pubmed.ncbi.nlm.nih.gov/${pmid}/`}
                target="_blank"
                rel="noreferrer"
                className="text-cyan underline decoration-slate/40 hover:decoration-cyan"
              >
                {pmid}
              </a>
            ))}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The old signal beside the new one. This is the entire argument, in two lines. */
function Contrast({ llmConfidence, verdict }) {
  return (
    <div className="border-y border-slate/20 py-4">
      <div className="flex items-baseline justify-between font-mono text-sm">
        <span className="text-slate">gpt-4o-mini confidence</span>
        <span className="text-bone tabular">
          {llmConfidence == null ? 'no score' : `${llmConfidence}/10`}
        </span>
      </div>
      <div className="mt-2 flex items-baseline justify-between font-mono text-sm">
        <span className="text-slate">verifier</span>
        <span className={VERDICT_TEXT_CLASS[verdict]}>{verdict}</span>
      </div>
    </div>
  )
}

function Tier4({ estimate }) {
  return (
    <div>
      <h3 className="font-mono text-xs tracking-widest text-slate uppercase">Wet lab</h3>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="font-mono text-sm">
          <div className="text-bone">{estimate.assayName}</div>
          <div className="text-slate tabular">
            ${estimate.estimatedCostUSD.toLocaleString()} est. &middot; {estimate.estimatedWeeks} weeks
          </div>
        </div>
        <button
          disabled
          className="cursor-not-allowed rounded border border-slate/30 px-4 py-2 font-mono text-xs text-slate"
        >
          Request quote
        </button>
      </div>
      <p className="mt-2 font-mono text-xs text-ochre">Mock estimate, not a quote.</p>
    </div>
  )
}

/**
 * Collapsed by default and deliberately last. It holds the two weakest parts of
 * the chain: the model-extracted drug-to-target sign, and the fact that protein
 * complexes were dropped when the network was built.
 */
function Audit({ claim, tier1 }) {
  const [open, setOpen] = useState(false)

  return (
    <div className="border-t border-slate/20 pt-4">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between font-mono text-xs tracking-widest text-slate uppercase"
        aria-expanded={open}
      >
        <span>Audit</span>
        <span>{open ? '\u2212' : '+'}</span>
      </button>

      {open && (
        <div className="mt-4 space-y-3 font-mono text-xs text-slate">
          <p>
            <span className="text-bone">{claim.drug} &#8594; {claim.target}</span> is the
            one edge in this chain extracted by a language model. Every later hop
            comes from OmniPath.
          </p>
          {claim.sourceQuote ? (
            <p className="border-l-2 border-slate/40 pl-3 text-bone">
              &ldquo;{claim.sourceQuote}&rdquo;
            </p>
          ) : (
            <p>No source span was returned for the drug-to-target sign.</p>
          )}
          {claim.extractionNotes ? <p>Notes: {claim.extractionNotes}</p> : null}
          <p>
            Required sign {tier1.requiredSign === -1 ? '\u2212' : '+'} because{' '}
            {claim.diseaseGene} is {claim.diseaseDirection} in {claim.disease}.
          </p>
          <p>
            Only the shortest routes are judged. Longer detours exist between
            almost any two genes and carry both signs, so counting them made
            every claim contested regardless of merit.
          </p>
          <p>
            Protein complexes are dropped when the network is built, so pathways
            that route only through a complex are invisible here.
          </p>
        </div>
      )}
    </div>
  )
}
