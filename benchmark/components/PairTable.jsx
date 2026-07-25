/**
 * All 50 pairs. Every aggregate above is recomputable from this table, which
 * is the point of showing it.
 */

import { Fragment, useState } from 'react'

import summary from '../data/summary.json'
import { verdictColor, verdictMark } from '../verdict.js'

function Verdict({ value }) {
  return (
    <span className={`font-mono text-xs ${verdictColor(value)}`}>
      {verdictMark(value)} {value}
    </span>
  )
}

function Score({ value }) {
  return <span className="font-mono text-xs text-bone tabular">{value ?? '\u2014'}</span>
}

export default function PairTable() {
  const [expanded, setExpanded] = useState(null)

  return (
    <div>
      <p className="mb-8 max-w-2xl text-base leading-relaxed text-slate">
        Every pair, both arms. Select a row for the mechanism and the chain the verifier
        used.
      </p>

      <div className="max-h-[32rem] overflow-auto rounded-lg border border-slate/25">
        <table className="w-full min-w-[44rem] border-collapse text-left">
          <thead className="sticky top-0 z-10 border-b border-slate/15 bg-ink-raised shadow-sm">
            <tr className="border-b border-slate/35">
              <Th>Drug / disease</Th>
              <Th>Target {'\u2192'} gene</Th>
              <Th align="right">LLM &#43;</Th>
              <Th align="right">LLM &minus;</Th>
              <Th>Popper &#43;</Th>
              <Th>Popper &minus;</Th>
            </tr>
          </thead>
          <tbody>
            {summary.rows.map((r) => {
              const open = expanded === r.pairId
              return (
                <Fragment key={r.pairId}>
                  <tr
                    onClick={() => setExpanded(open ? null : r.pairId)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setExpanded(open ? null : r.pairId)
                      }
                    }}
                    tabIndex={0}
                    className="cursor-pointer border-b border-slate/15 hover:bg-ink-raised focus:bg-ink-raised"
                  >
                    <Td>
                      <span className="text-sm text-bone">{r.drug}</span>
                      <span className="block text-xs text-slate">{r.disease}</span>
                    </Td>
                    <Td>
                      <span className="font-mono text-xs text-slate">
                        {r.target} {'\u2192'} {r.diseaseGene}
                      </span>
                    </Td>
                    <Td align="right">
                      <Score value={r.llmScoreCorrect} />
                    </Td>
                    <Td align="right">
                      <Score value={r.llmScoreCorrupted} />
                    </Td>
                    <Td>
                      <Verdict value={r.verifierCorrect} />
                    </Td>
                    <Td>
                      <Verdict value={r.verifierCorrupted} />
                    </Td>
                  </tr>
                  {open ? (
                    <tr className="border-b border-slate/15 bg-ink-raised">
                      <td colSpan={6} className="px-4 py-5">
                        <p className="mb-3 max-w-3xl text-xs leading-relaxed text-slate">
                          {r.mechanismNote}
                        </p>
                        <p className="font-mono text-xs text-bone">
                          {r.explanationCorrect}
                        </p>
                        <p className="mt-1 font-mono text-xs text-slate">
                          inverted {r.invertedField} {'\u2192'} {r.explanationCorrupted}
                        </p>
                        {r.pathCorrect?.steps?.length ? (
                          <p className="mt-3 font-mono text-[11px] text-slate">
                            evidence:{' '}
                            {r.pathCorrect.steps.flatMap((s) => s.pmids).slice(0, 6).map((pmid) => (
                              <a
                                key={pmid}
                                href={`https://pubmed.ncbi.nlm.nih.gov/${pmid}/`}
                                target="_blank"
                                rel="noreferrer"
                                className="mr-2 underline decoration-slate/50 underline-offset-2 hover:text-cyan"
                              >
                                {pmid}
                              </a>
                            ))}
                          </p>
                        ) : null}
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>

      <p className="mt-4 font-mono text-[11px] text-slate">
        &#43; documented mechanism &nbsp;&nbsp; &minus; one sign inverted
      </p>
    </div>
  )
}

// Tailwind scans source for complete class names, so these cannot be built by
// interpolation — `text-${align}` produces no CSS at all.
const ALIGN = { left: 'text-left', right: 'text-right' }

function Th({ children, align = 'left' }) {
  return (
    <th
      className={`px-4 py-3 font-mono text-[10px] uppercase tracking-[0.14em] font-normal text-slate ${ALIGN[align]}`}
    >
      {children}
    </th>
  )
}

function Td({ children, align = 'left' }) {
  return <td className={`px-4 py-3 align-top ${ALIGN[align]}`}>{children}</td>
}
