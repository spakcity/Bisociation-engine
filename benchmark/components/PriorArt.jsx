/**
 * The verifier is old and peer-reviewed. The generator is new. The claim being
 * made is that nobody had connected them, not that sign consistency is novel.
 */

const CITATIONS = [
  {
    authors: 'Guziolowski, Veber, Le Borgne, Radulescu, Siegel',
    year: '2007',
    title:
      'Checking consistency between expression data and large scale regulatory networks: a case study',
    venue: 'Journal of Biological Physics and Chemistry',
  },
  {
    authors: 'Gebser, Schaub, Thiele, Veber',
    year: '2011',
    title:
      'Detecting inconsistencies in large biological networks with answer set programming',
    venue: 'Theory and Practice of Logic Programming',
  },
  {
    authors: 'Thiele, Cerone, Saez-Rodriguez, Siegel, Guziolowski, Klamt',
    year: '2015',
    title:
      'Extended notions of sign consistency to relate experimental data to signaling and regulatory network topologies',
    venue: 'BMC Bioinformatics',
  },
]

export default function PriorArt() {
  return (
    <div>
      <p className="mb-10 max-w-2xl text-base leading-relaxed text-slate">
        None of the checking here is new. Sign consistency between experimental data and
        regulatory networks has been formalised, implemented, and peer-reviewed for
        roughly twenty years.{' '}
        <span className="text-bone">
          What is new is the thing being checked: hypotheses a language model wrote a
          second ago, at a rate no committee can review.
        </span>
      </p>

      <ol className="space-y-5">
        {CITATIONS.map((c) => (
          <li key={c.year + c.authors} className="border-l-2 border-slate/25 pl-5">
            <p className="text-sm leading-relaxed text-bone">{c.title}</p>
            <p className="mt-1 font-mono text-xs text-slate">
              {c.authors} &middot; {c.year} &middot; {c.venue}
            </p>
          </li>
        ))}
      </ol>

      <p className="mt-10 max-w-2xl text-sm leading-relaxed text-slate">
        The interaction network used here and the sign-consistency method come out of the
        same lab. Wiring a generator into that verifier is the obvious next step, not a
        clever one.
      </p>
    </div>
  )
}
