import Claim, { ClaimPrediction, ClaimScope } from './components/Claim.jsx'
import DeterminismStrip from './components/DeterminismStrip.jsx'
import Distributions from './components/Distributions.jsx'
import Headline from './components/Headline.jsx'
import Limitations from './components/Limitations.jsx'
import Method from './components/Method.jsx'
import Methodology from './components/Methodology.jsx'
import PairTable from './components/PairTable.jsx'
import PriorArt from './components/PriorArt.jsx'
import RealityCheck from './components/RealityCheck.jsx'
import ResultsTable from './components/ResultsTable.jsx'
import summary from './data/summary.json'

/** Shared gutter. Every section aligns to it; nothing is full-bleed. */
function Section({ children, eyebrow, className = '' }) {
  return (
    <section className={`mx-auto w-full max-w-4xl px-6 ${className}`}>
      {eyebrow ? (
        <p className="mb-8 font-mono text-[11px] uppercase tracking-[0.18em] text-slate">
          {eyebrow}
        </p>
      ) : null}
      {children}
    </section>
  )
}

function Rule() {
  return <hr className="mx-auto my-24 w-full max-w-4xl border-0 border-t border-slate/20" />
}

export default function App() {
  return (
    <main className="min-h-svh bg-ink text-bone">
      <Section className="pt-16 sm:pt-24">
        <header className="mb-16 flex flex-wrap items-baseline justify-between gap-4">
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-bone">
            Popper
          </span>
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-slate">
            Two benchmarks &middot; sign-flip ablation, clinical outcomes
          </span>
        </header>

        {/* The strip is the headline. Nothing goes above it. */}
        <DeterminismStrip />
      </Section>

      <Rule />

      <Section eyebrow="The claim">
        <Claim />
        <ClaimPrediction />
        <ClaimScope />
      </Section>

      <Rule />

      <Section eyebrow="The method">
        <Method />
      </Section>

      <Rule />

      <Section eyebrow="The result">
        <Headline />
      </Section>

      <Rule />

      <Section eyebrow="Evaluations">
        <ResultsTable />
      </Section>

      <Rule />

      <Section eyebrow="Distributions">
        <Distributions />
      </Section>

      <Rule />

      <Section eyebrow={`All ${summary.n} pairs`}>
        <PairTable />
      </Section>

      <Rule />

      <Section eyebrow="Second benchmark &middot; against real outcomes">
        <RealityCheck />
      </Section>

      <Rule />

      <Section eyebrow="What this does not prove">
        <Limitations />
      </Section>

      <Rule />

      <Section eyebrow="Prior art">
        <PriorArt />
      </Section>

      <Rule />

      <Section eyebrow="Methodology" className="pb-32">
        <Methodology />
      </Section>
    </main>
  )
}
