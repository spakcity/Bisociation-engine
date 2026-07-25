import summary from './data/summary.json'

/** Shared page gutter. Every section aligns to this, nothing is full-bleed. */
export function Section({ children, className = '' }) {
  return (
    <section className={`mx-auto w-full max-w-4xl px-6 ${className}`}>{children}</section>
  )
}

/** Small all-caps marker above a section. Never a sentence. */
export function Eyebrow({ children }) {
  return (
    <p className="mb-6 font-mono text-[11px] uppercase tracking-[0.18em] text-slate">
      {children}
    </p>
  )
}

export default function App() {
  return (
    <main className="min-h-svh bg-ink pb-32 text-bone">
      <Section className="pt-20">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-slate">
          Popper — sign-flip ablation, n={summary.n}
        </p>
      </Section>
    </main>
  )
}
