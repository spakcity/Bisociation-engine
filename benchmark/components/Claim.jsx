import summary from '../data/summary.json'

/** One sentence stating exactly what is being tested. Nothing else. */
export default function Claim() {
  return (
    <p className="max-w-3xl font-display text-3xl leading-snug text-bone sm:text-4xl">
      A language model&rsquo;s confidence does not reliably track the direction of a
      causal mechanism.{' '}
      <span className="text-slate">Sign consistency does, and it shows its work.</span>
    </p>
  )
}

/** Restates the claim as the measurable prediction the run either met or did not. */
export function ClaimPrediction() {
  const { llmEndorsement, verifierEndorsedCorrupted, n } = summary
  return (
    <p className="mt-8 max-w-2xl text-base leading-relaxed text-slate">
      Prediction: reversing one sign leaves the prose equally fluent, so a scorer
      should keep endorsing it, while a solver that multiplies signs should not.
      Across {n} pairs the model endorsed{' '}
      <span className="font-mono text-bone">{llmEndorsement.endorsed}</span> of{' '}
      <span className="font-mono text-bone">{n}</span> reversed mechanisms; the
      verifier endorsed{' '}
      <span className="font-mono text-bone">{verifierEndorsedCorrupted}</span>.
    </p>
  )
}

/** The scope line. It belongs next to the claim, not buried in the footnotes. */
export function ClaimScope() {
  return (
    <p className="mt-6 max-w-2xl text-base leading-relaxed text-slate">
      That is the whole claim. A second benchmark on this page tests the larger one
      &mdash; whether either system can tell a drug that worked in humans from one that
      failed &mdash; and the solver is at chance there while the model is not. Detecting
      a reversed mechanism and forecasting a trial are different problems, and only the
      first is being won.
    </p>
  )
}
