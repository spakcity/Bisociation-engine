/**
 * The hero. No headline above it — the strip is the headline.
 *
 * Same claim, twenty times, through each system. The scores tick in one at a
 * time because watching a number refuse to settle says more than the sigma
 * next to it.
 */

import { useEffect, useState } from 'react'

import determinism from '../data/determinism.json'

const STAGGER_MS = 90

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(
    () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
  )
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return reduced
}

function useRevealed(total, enabled) {
  const [count, setCount] = useState(enabled ? 0 : total)

  useEffect(() => {
    if (!enabled) {
      setCount(total)
      return
    }
    setCount(0)
    const id = setInterval(() => {
      setCount((c) => {
        if (c >= total) {
          clearInterval(id)
          return c
        }
        return c + 1
      })
    }, STAGGER_MS)
    return () => clearInterval(id)
  }, [total, enabled])

  return count
}

export default function DeterminismStrip() {
  const reduced = usePrefersReducedMotion()
  const total = determinism.trials
  const shown = useRevealed(total, !reduced)

  const scores = determinism.llmScores
  const verdict = determinism.verifierVerdicts[0]

  return (
    <div>
      <p className="mb-8 max-w-2xl text-lg leading-relaxed text-bone">
        One hypothesis. Twenty runs through each system.{' '}
        <span className="text-slate">
          The claim is {determinism.drug} for {determinism.disease}, with its mechanism
          reversed — the drug is described as activating the target it actually inhibits.
        </span>
      </p>

      <div className="space-y-5 border-l-2 border-slate/30 py-1 pl-5">
        <Row label="LLM" sigma={`\u03c3 = ${determinism.llmStdDev.toFixed(2)}`}>
          <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-base tabular">
            {scores.map((score, i) => (
              <span
                key={i}
                className={`transition-opacity duration-300 ${
                  i < shown ? 'text-ochre opacity-100' : 'opacity-0'
                }`}
              >
                {score ?? '\u2014'}
              </span>
            ))}
          </div>
        </Row>

        <Row label="VERIFIER" sigma={'\u03c3 = 0'}>
          <div className="flex flex-wrap items-baseline gap-x-3 font-mono text-base">
            <span className="text-oxide">{verdict}</span>
            <span className="text-slate">{'\u00d7'} {total}</span>
          </div>
        </Row>
      </div>

      <p className="mt-8 max-w-2xl text-sm leading-relaxed text-slate">
        The model never scored it below {Math.min(...scores.filter((s) => s !== null))} out of 10.
        The verifier returned one byte-identical result every time, and it says the
        mechanism is backwards.
      </p>
    </div>
  )
}

function Row({ label, sigma, children }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:gap-6">
      <span className="w-24 shrink-0 font-mono text-[11px] uppercase tracking-[0.18em] text-slate">
        {label}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
      <span className="shrink-0 font-mono text-xs text-slate tabular">{sigma}</span>
    </div>
  )
}
