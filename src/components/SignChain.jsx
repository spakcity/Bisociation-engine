import { useEffect, useState } from 'react'
import { signGlyph, VERDICT_TEXT_CLASS } from '../ui/verdict'

/**
 * The signature element: a claim rendered as its arithmetic.
 *
 * Set entirely in mono because every character of it is machine output — the
 * gene symbols came from OmniPath, the signs came from curated interactions, and
 * the product is multiplication. Nothing here was written by a model.
 *
 * Steps appear left to right as the product accumulates, and the final line
 * resolves last with a beat before it lands, because the arithmetic arriving
 * before its own conclusion is the whole point.
 */
const STEP_STAGGER_MS = 140
const VERDICT_BEAT_MS = 320

/**
 * Callers should pass a key tied to the hypothesis, so switching claims
 * remounts this and the chain replays from the start rather than needing to be
 * reset from inside an effect.
 */
export default function SignChain({ claim, path, verdict, requiredSign, animate = true }) {
  const steps = path?.steps ?? []
  const totalNodes = steps.length + 1
  const [ticks, setTicks] = useState(0)

  useEffect(() => {
    if (!animate) return
    const id = setInterval(() => {
      setTicks((n) => {
        if (n > totalNodes) {
          clearInterval(id)
          return n
        }
        return n + 1
      })
    }, STEP_STAGGER_MS)
    return () => clearInterval(id)
  }, [animate, totalNodes])

  const shown = animate ? ticks : totalNodes + 1
  const factors = [claim.drugEffectOnTarget, ...steps.map((s) => s.sign)]
  const product = path?.netSign ?? 0
  const verdictReady = shown > totalNodes

  return (
    <div className="font-mono text-sm">
      <div className="flex flex-wrap items-center gap-x-1 gap-y-2 leading-relaxed">
        <span className="text-bone">{claim.drug}</span>

        <Arrow sign={claim.drugEffectOnTarget} visible={shown >= 1} nRefs={null} />

        <span className={shown >= 1 ? 'text-bone' : 'text-slate/30'}>{claim.target}</span>

        {steps.map((step, i) => (
          <span key={`${step.from}-${step.to}`} className="flex items-center gap-x-1">
            <Arrow sign={step.sign} visible={shown >= i + 2} nRefs={step.nRefs} />
            <span className={shown >= i + 2 ? 'text-bone' : 'text-slate/30'}>{step.to}</span>
          </span>
        ))}
      </div>

      <div
        className={`mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1 tabular transition-opacity duration-300 ${
          verdictReady ? 'opacity-100' : 'opacity-0'
        }`}
        style={{ transitionDelay: verdictReady ? `${VERDICT_BEAT_MS}ms` : '0ms' }}
      >
        <span className="text-slate">
          {factors.map(signGlyph).join(' \u00D7 ')} = {signGlyph(product)}
        </span>
        <span className="text-slate">required {signGlyph(requiredSign)}</span>
        <span className={VERDICT_TEXT_CLASS[verdict]}>{verdict}</span>
      </div>

      {steps.length === 0 && (
        <p className="mt-3 text-xs text-slate">
          {claim.target} is the disease gene, so the drug&apos;s own effect is the whole chain.
        </p>
      )}
    </div>
  )
}

/** One hop. Hovering reveals how many publications carry it. */
function Arrow({ sign, visible, nRefs }) {
  const tone = sign === 1 ? 'text-cyan' : sign === -1 ? 'text-oxide' : 'text-slate'
  return (
    <span
      className={`inline-flex items-center transition-opacity duration-200 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
      title={nRefs == null ? 'Extracted from pharmacology text, not the network' : `${nRefs} publications`}
    >
      <span className="text-slate">&#8212;(</span>
      <span className={tone}>{signGlyph(sign)}</span>
      <span className="text-slate">)&#8594;</span>
    </span>
  )
}
