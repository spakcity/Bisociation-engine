import { VERDICT_GLYPH, VERDICT_TEXT_CLASS } from '../ui/verdict'

/**
 * The four tiers for the selected hypothesis, as a persistent rail.
 *
 * Reads top to bottom as a filter: logic first because it is free and
 * deterministic, wet lab last because it costs money. Tiers 2 through 4 annotate
 * and never overrule — finalVerdict is always Tier 1's, so a SUPPORTED genetics
 * row next to a REFUTED logic row is information, not a contradiction.
 */
export default function LadderRail({ hypothesis, tier3 }) {
  if (hypothesis == null) return null

  const { tier1, tier2, tier4, finalVerdict } = hypothesis

  return (
    <div className="pointer-events-none absolute top-1/2 right-6 z-10 hidden -translate-y-1/2 lg:block">
      <div className="w-80 space-y-px rounded-lg border border-slate/25 bg-ink-raised/85 p-4 backdrop-blur-xl">
        <Row
          tier="TIER 1"
          name="LOGIC"
          glyph={VERDICT_GLYPH[finalVerdict]}
          glyphClass={VERDICT_TEXT_CLASS[finalVerdict]}
          value={finalVerdict}
          valueClass={VERDICT_TEXT_CLASS[finalVerdict]}
          detail={tier1.explanation}
        />

        <Row
          tier="TIER 2"
          name="GENETICS"
          glyph={tier2 == null ? '\u2014' : '\u25CB'}
          value={tier2 == null ? 'not run' : tier2.status.toLowerCase()}
          detail={
            tier2?.associationScore == null
              ? undefined
              : `association ${tier2.associationScore.toFixed(2)}`
          }
        />

        <Tier3Row tier3={tier3} />

        <Row
          tier="TIER 4"
          name="WET LAB"
          glyph={'\u2014'}
          value={`$${tier4.estimatedCostUSD.toLocaleString()} est.`}
          detail={`${tier4.assayName} \u00B7 ${tier4.estimatedWeeks} weeks \u00B7 mock`}
        />
      </div>
    </div>
  )
}

function Tier3Row({ tier3 }) {
  if (tier3 == null) {
    return <Row tier="TIER 3" name="PRIOR ART" glyph={'\u2014'} value="checking" />
  }

  const failure = tier3.status === 'PRIOR_FAILURE'
  const lead = tier3.trials[0]

  return (
    <Row
      tier="TIER 3"
      name="PRIOR ART"
      glyph={failure ? VERDICT_GLYPH.REFUTED : tier3.status === 'CLEAR' ? '\u25CB' : '\u25D0'}
      glyphClass={failure ? 'text-oxide' : undefined}
      value={
        lead == null
          ? tier3.status.replace('_', ' ').toLowerCase()
          : `${lead.nctId} ${lead.overallStatus.toLowerCase()}`
      }
      valueClass={failure ? 'text-oxide' : undefined}
      // The sponsor's own words, unedited.
      detail={lead?.whyStopped}
      detailClass={failure ? 'text-ochre' : undefined}
    />
  )
}

function Row({ tier, name, glyph, glyphClass, value, valueClass, detail, detailClass }) {
  return (
    <div className="border-b border-slate/15 py-2 last:border-0">
      <div className="flex items-baseline gap-3 font-mono text-xs">
        <span className="w-12 shrink-0 text-slate">{tier}</span>
        <span className="w-20 shrink-0 text-slate">{name}</span>
        <span className={`w-4 shrink-0 ${glyphClass ?? 'text-slate'}`}>{glyph}</span>
        <span className={`truncate ${valueClass ?? 'text-bone'}`}>{value}</span>
      </div>
      {detail != null && detail.length > 0 && (
        <p className={`mt-1 pl-[8.75rem] font-mono text-[11px] leading-snug ${detailClass ?? 'text-slate'}`}>
          {detail}
        </p>
      )}
    </div>
  )
}
