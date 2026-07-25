/**
 * The signature element. Every sign, arrow, gene symbol, and piece of
 * arithmetic on this page is set in mono, because mono means machine-checked.
 */

const VERDICT_COLOR = {
  CONSISTENT: 'text-cyan',
  REFUTED: 'text-oxide',
  CONTESTED: 'text-ochre',
  UNDETERMINED: 'text-slate',
}

const VERDICT_MARK = {
  CONSISTENT: '\u2713',
  REFUTED: '\u2715',
  CONTESTED: '\u25d1',
  UNDETERMINED: '\u25cb',
}

export function verdictColor(verdict) {
  return VERDICT_COLOR[verdict] ?? 'text-slate'
}

export function verdictMark(verdict) {
  return VERDICT_MARK[verdict] ?? '\u25cb'
}

function signGlyph(sign) {
  if (sign === 1) return '+'
  if (sign === -1) return '\u2212'
  return '?'
}

function signTone(sign, flipped) {
  if (flipped) return 'text-ochre'
  if (sign === 0) return 'text-slate'
  return 'text-bone'
}

/**
 * @param {object} props
 * @param {string} props.drug
 * @param {number} props.drugEffect     drug -> target, the LLM-extracted link
 * @param {string} props.target
 * @param {Array<{to: string, sign: number, nRefs?: number}>} props.steps
 * @param {boolean} [props.flipFirst]   highlight the inverted drug->target sign
 */
export function SignChain({ drug, drugEffect, target, steps = [], flipFirst = false }) {
  return (
    <div className="flex flex-wrap items-center gap-x-1 gap-y-2 font-mono text-sm">
      <span className="text-bone">{drug}</span>
      <Arrow sign={drugEffect} flipped={flipFirst} />
      <span className="text-bone">{target}</span>
      {steps.map((step, i) => (
        <span key={`${step.to}-${i}`} className="flex items-center gap-x-1">
          <Arrow sign={step.sign} nRefs={step.nRefs} />
          <span className="text-bone">{step.to}</span>
        </span>
      ))}
    </div>
  )
}

function Arrow({ sign, nRefs, flipped = false }) {
  const label = nRefs == null ? undefined : `${nRefs} supporting publications`
  return (
    <span
      className={`inline-flex items-center ${signTone(sign, flipped)}`}
      title={label}
    >
      <span className="text-slate">{'\u2500\u2500('}</span>
      <span className={flipped ? 'font-bold' : ''}>{signGlyph(sign)}</span>
      <span className="text-slate">{')\u2500\u2500\u25b6'}</span>
    </span>
  )
}

/**
 * The line that resolves last: the product, what the disease requires, and the
 * verdict those two force.
 */
export function Arithmetic({ drugEffect, steps = [], netSign, requiredSign, verdict }) {
  const factors = [drugEffect, ...steps.map((s) => s.sign)]
  return (
    <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2 font-mono text-sm tabular">
      <span className="text-bone">
        {factors.map(signGlyph).join(' \u00d7 ')} = {signGlyph(netSign)}
      </span>
      <span className="text-slate">
        required {signGlyph(requiredSign)}
      </span>
      <span className={`font-bold ${verdictColor(verdict)}`}>
        {verdictMark(verdict)} {verdict}
      </span>
    </div>
  )
}
