// The four words, and how each one looks.
//
// Verdicts are the interface vocabulary: these exact strings appear everywhere,
// and nothing else does. No "likely", no "promising", no percentages standing in
// for a verdict. One definition so a colour cannot mean one thing on the graph
// and another in the receipt.

/** Edge colours in the 3D graph. Higher alpha than panel colours to survive additive blending. */
export const VERDICT_EDGE_COLOR = {
  REFUTED: 'rgba(196,67,43,0.85)',
  CONTESTED: 'rgba(200,155,60,0.8)',
  CONSISTENT: 'rgba(79,209,197,0.85)',
  UNDETERMINED: 'rgba(90,100,114,0.5)',
}

/** Before Compile runs, and for pairs that never compiled: present but quiet. */
export const UNCOMPILED_EDGE_COLOR = 'rgba(90,100,114,0.28)'

export const VERDICT_TEXT_CLASS = {
  REFUTED: 'text-oxide',
  CONTESTED: 'text-ochre',
  CONSISTENT: 'text-cyan',
  UNDETERMINED: 'text-slate',
}

/**
 * Glyphs for the ladder rail. Deliberately not a checkmark for CONSISTENT:
 * falsification only ever means not yet dead, never proven.
 */
export const VERDICT_GLYPH = {
  REFUTED: '\u2715',
  CONTESTED: '\u25D0',
  CONSISTENT: '\u25CF',
  UNDETERMINED: '\u2014',
}

export function verdictEdgeColor(verdict) {
  return VERDICT_EDGE_COLOR[verdict] ?? UNCOMPILED_EDGE_COLOR
}

/** A refuted edge is drawn thickest. The kill is the finding. */
export function verdictEdgeWidth(verdict) {
  if (verdict === 'REFUTED') return 1.6
  if (verdict === 'CONSISTENT') return 1.3
  if (verdict === 'CONTESTED') return 1.1
  return 0.4
}

/** Renders a Sign as the symbol used in every chain and product. */
export function signGlyph(sign) {
  if (sign === 1) return '+'
  if (sign === -1) return '\u2212'
  return '?'
}
