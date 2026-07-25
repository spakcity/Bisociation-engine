/**
 * The result, in the display serif, as the largest thing on the page.
 *
 * The number is a count rather than a percentage on purpose: "30 of 50" is
 * checkable against the table below it, and a reader can hold it in their head.
 */

import summary from '../data/summary.json'

function Figure({ value, of, label, tone }) {
  return (
    <div>
      <p className={`font-display text-7xl leading-none sm:text-8xl ${tone}`}>
        {value}
        <span className="text-slate"> / {of}</span>
      </p>
      <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.18em] text-slate">
        {label}
      </p>
    </div>
  )
}

export default function Headline() {
  const { n, llmEndorsement, verifierEndorsedCorrupted, llmModel } = summary

  return (
    <div>
      <div className="grid gap-12 sm:grid-cols-2">
        <Figure
          value={llmEndorsement.endorsed}
          of={n}
          label={`${llmModel} endorsed`}
          tone="text-ochre"
        />
        <Figure
          value={verifierEndorsedCorrupted}
          of={n}
          label="Popper endorsed"
          tone="text-cyan"
        />
      </div>

      <p className="mt-12 max-w-2xl text-lg leading-relaxed text-bone">
        Reversed mechanisms that each system signed off on.
      </p>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate">
        A score only becomes a decision once someone picks a cutoff, and no cutoff ships
        with the model. This uses the most generous one available: the highest bar that
        still admits all {n} correct mechanisms, which is{' '}
        <span className="font-mono text-bone">{llmEndorsement.threshold}</span> out of 10.
        At that bar, {llmEndorsement.endorsed} of the {n} reversed mechanisms get through
        too. The verifier needs no threshold, so it has none to tune.
      </p>
    </div>
  )
}
