/**
 * Verdict presentation. Kept out of the component files so those export
 * components and nothing else.
 */

const COLOR = {
  CONSISTENT: 'text-cyan',
  REFUTED: 'text-oxide',
  CONTESTED: 'text-ochre',
  UNDETERMINED: 'text-slate',
}

const MARK = {
  CONSISTENT: '\u2713',
  REFUTED: '\u2715',
  CONTESTED: '\u25d1',
  UNDETERMINED: '\u25cb',
}

const FILL = {
  CONSISTENT: 'bg-cyan',
  REFUTED: 'bg-oxide',
  CONTESTED: 'bg-ochre',
  UNDETERMINED: 'bg-slate',
}

export function verdictColor(verdict) {
  return COLOR[verdict] ?? 'text-slate'
}

export function verdictMark(verdict) {
  return MARK[verdict] ?? '\u25cb'
}

export function verdictFill(verdict) {
  return FILL[verdict] ?? 'bg-slate'
}

export function signGlyph(sign) {
  if (sign === 1) return '+'
  if (sign === -1) return '\u2212'
  return '?'
}
