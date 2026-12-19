<div align="center">

# Bisociation Engine

**Conjecture by collision. Refutation by arithmetic.**<br/>
A language model cross-connects a drug and a disease to propose repurposing hypotheses; **Popper**, a deterministic verifier, compiles each one into a signed causal chain and tries to break it against 61,420 curated molecular interactions.

![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white) ![TypeScript](https://img.shields.io/badge/contract-TypeScript-3178c6?logo=typescript&logoColor=white) ![Three.js](https://img.shields.io/badge/Three.js-WebGL-111?logo=threedotjs&logoColor=white) ![OmniPath](https://img.shields.io/badge/OmniPath-signed_network-0d7a72) ![Tests](https://img.shields.io/badge/tests-101_passing-0d7a72) ![License](https://img.shields.io/badge/license-MIT-yellow)

<img src="docs/media/receipt-contested.jpg" width="100%" alt="Popper receipt for imatinib in chronic myeloid leukemia: the claim Imatinib −(−)→ ABL1 −(+)→ TP53 −(−)→ IL6, its sign product, 5 of 8 shortest paths consistent and 3 refuted, verdict CONTESTED, with PubMed IDs for every hop"/>

<sub>A real receipt: imatinib in chronic myeloid leukemia. Every hop carries its PubMed IDs; the verdict is a sign product, not a model's opinion.</sub>

</div>

## The idea

Two philosophers frame this project.

**Arthur Koestler** argued in *The Act of Creation* (1964) that discovery happens at the intersection of two frames of reference that were never meant to meet. He called it *bisociation*. It is the shape of most breakthroughs: knowledge from one field colliding with a problem from another. If that is what creativity is, it can be engineered. Decompose two domains into their parts, connect every part of one to every part of the other, and search the space in between.

Language models are very good at that half. They propose fluently and without fatigue. They are also bad judges of their own proposals: a model's confidence in a mechanism often barely moves when the mechanism is reversed.

**Karl Popper** supplies the other half. A claim is scientific only if it can fail, and no number of agreeing observations proves it, while a single contradiction can refute it. So the engine splits the two roles. The model conjectures. A compiler turns each conjecture into a claim precise enough to be wrong, and an arithmetic check against curated biology tries to refute it. What survives is not called true. It is called `CONSISTENT`: not yet refuted, which is the most any test can honestly say.

<img src="docs/media/pipeline.svg" width="100%" alt="Pipeline: decompose, bisociate and select produce conjectures with a language model; compile, solve and verdict test them deterministically"/>

## How it works

### Conjecture: the Bisociation Engine

1. **Decompose.** A drug and a disease are fetched from [PubChem](https://pubchem.ncbi.nlm.nih.gov/) (mechanisms, targets, pharmacology), optionally grounded with [DisGeNET](https://www.disgenet.org/) gene-disease associations, and decomposed by an LLM into typed graph nodes. Each side renders as a 3D force-directed graph.
2. **Bisociate.** Every drug node is connected to every disease node. Six to ten nodes per side is up to a hundred cross edges, each a candidate mechanism.
3. **Select.** Compiling a hundred edges would be a hundred LLM calls for a graph nobody can read, so groundability is the filter: an edge is a hypothesis only if both ends resolve to genes in the signed network (exact symbol, normalised, alias, or via DisGeNET). Rejected edges stay on screen in slate, with their reason, so what could not be tested stays visible.

### Refutation: Popper

4. **Compile.** The model's only remaining job is to emit a `CompiledClaim`: the drug's sign on its target, extracted from PubChem pharmacology text, with the source span quoted. If the model is unreachable, a hand-verified offline table of drug-target signs is used instead. Every later hop comes from curated data, never the model.
5. **Solve.** The claim "drug *D* treats disease *E* through gene *G*" becomes a product of signs: inhibition is −1, activation +1, unknown 0. If *G* is elevated in *E*, therapy must push it down, so the required sign is −1. The solver enumerates the **shortest** signed paths from target to *G* in the network and multiplies the signs along each one:

$$\sigma(p) = \prod_{e \in p} \sigma(e), \qquad \sigma \in \lbrace -1, 0, +1 \rbrace$$

A path is **consistent** when $\sigma(p)$ equals the required sign, **refuted** when it is the opposite, and **undetermined** when it is 0.


6. **Verdict.** Path counts become one of four verdicts. They are never averaged into a score.

| Verdict | Meaning |
|---|---|
| `CONSISTENT` | Every decisive path agrees with the required direction |
| `REFUTED` | Every decisive path pushes the disease gene the wrong way |
| `CONTESTED` | Paths disagree; the counts are shown rather than averaged |
| `UNDETERMINED` | No signed path within the depth limit, or every path crosses an unknown edge |

Each edge in the merged graph recolours as its verdict lands (cyan, oxide, ochre, slate). Clicking an edge opens its **receipt**: the sign chain, the arithmetic, the path counts, the PMIDs behind each hop, and an Audit section that quarantines the one model-extracted edge next to the text it came from.

<img src="docs/media/graph-verdicts.jpg" width="100%" alt="Merged imatinib and chronic myeloid leukemia graph after compiling: cross edges coloured cyan for consistent and ochre for contested, with the four-tier ladder for the selected hypothesis"/>

### The evidence ladder

Tier 1 decides. Tiers 2 to 4 annotate and never overrule: `Hypothesis.finalVerdict` is always `tier1.verdict`.

| Tier | Question | Source |
|---|---|---|
| 1 · Logic | Does the sign arithmetic hold? | Signed network, deterministic |
| 2 · Genetics | Is the gene associated with the disease? | DisGeNET (optional) |
| 3 · Prior art | Has anyone tried this, and why did it stop? | ClinicalTrials.gov v2; `whyStopped` quoted verbatim |
| 4 · Wet lab | What would it cost to test? | Mock estimates, labelled as such |

## Engineering

**A frozen contract.** [`src/types.ts`](src/types.ts) owns the vocabulary and the arithmetic: `Sign`, `Verdict`, `multiplySigns`, `classifyNetSign`, `verdictFromCounts`, and the limits `MAX_PATH_DEPTH = 3`, `MIN_EDGE_REFS = 3`, `MAX_PATHS_ENUMERATED = 200`. Both the app and the benchmark import it and neither reimplements it, so they cannot disagree about what a sign product means.

**The signed network.** [`scripts/build-network.mjs`](scripts/build-network.mjs) merges OmniPath, DoRothEA (confidence A–C) and CollecTRI into an adjacency list of `[target, sign, refCount, pmids]` tuples: 9,456 genes and 61,420 signed edges, committed as `public/omnipath.json` so the app never queries OmniPath at run time. Where sources disagree on an interaction's direction, the edge is set to 0 rather than majority-ruled (131 edges).

**Two rules that made the verdict mean something.**
- *Only shortest routes are judged.* Enumerating every route up to the depth limit found paths of both signs for almost every pair, so nearly everything came out `CONTESTED` and the verdict decided nothing. A three-hop detour through a transcriptional hub is not the mechanism anyone is asserting.
- *An evidence floor.* Edges with fewer than three supporting publications are not walked at all. Thousands of single-publication interactions are what let a network reach anything from anything.

**Pure engine.** `src/engine/` has no network access and no LLM: `paths.ts` (bounded enumeration with reachability pruning), `solve.ts` (`CompiledClaim → Tier1Result`), `explain.ts` (template sentences, never model-written), `select.ts` (groundability and ranking), and `pipeline.js`, which streams compile → solve → annotate so edges recolour one at a time.

**Keys stay server-side.** `api/llm.js` and `api/proxy.js` run as Vite middleware in development and as Vercel functions in production, from the same files. The key is deliberately un-prefixed: a `VITE_` variable would be inlined into the browser bundle.

## Benchmark: does it beat the model's own judgement?

A sign-flip ablation over 50 documented drug-disease mechanisms. Each is duplicated with exactly one sign inverted, so the two versions differ by a single word and nothing about the writing separates them. Only the arithmetic does.

<img src="docs/media/bench-sign-flip.jpg" width="100%" alt="Ruxolitinib for myelofibrosis: the documented mechanism scores 9/10 with the model and is CONSISTENT; with one sign inverted the model scores it 10/10 and Popper returns REFUTED"/>

| Evaluation | gpt-4o-mini | Popper |
|---|---|---|
| Reversed mechanisms endorsed (of 50) | 30 | **1** |
| Correct mechanisms retained | **100%** | 86% |
| Arm separation (AUROC) | 0.753 | **0.970** |
| Reproducibility (σ over 20 identical runs) | 0.30 | **0.00** |
| Abstention rate | 0% | 12% |
| Cites its evidence | no | yes |

<img src="docs/media/bench-result.jpg" width="100%" alt="30 of 50 reversed mechanisms endorsed by gpt-4o-mini versus 1 of 50 by Popper"/>

**What it does not show.** A second benchmark asks the larger question: can either system tell a drug that worked in humans from one that failed? On 30 real clinical outcomes (15 approved, 15 failed), the model scores an AUROC of 0.92 and Popper 0.53, which is chance. Detecting a reversed mechanism and forecasting a trial are different problems, and only the first is being won. The full page, with distributions, prior art and methodology, is at `/benchmark.html`; reproduction steps are in [benchmark/README.md](benchmark/README.md).

## Getting started

**Requirements:** Node 24+ (the benchmark scripts import the TypeScript contract directly) and an OpenAI API key for live decomposition and compiling.

```bash
git clone https://github.com/spakcity/Bisociation-engine.git && cd Bisociation-engine
npm install
echo "OPENAI_API_KEY=sk-..." > .env
npm run dev
```

Open the app and pick a **demo pair** (imatinib, tofacitinib, rosiglitazone, dexamethasone). These load precompiled graphs and skip PubChem and decomposition. Or enter any drug and disease. Toggle **DisGeNET + LLM** on the input screen and paste a free [DisGeNET](https://www.disgenet.org/) key to ground the disease side in association data.

| Command | What it does |
|---|---|
| `npm run dev` | App with `/api/*` served by Vite middleware |
| `npm test` | Solver, selection, agreement and pipeline tests (Vitest) |
| `npm run typecheck` | `tsc --noEmit` against the frozen contract |
| `npm run build:network` | Regenerate `public/omnipath.json` from OmniPath |
| `node --test benchmark/solve.test.mjs` | Benchmark solver tests |
| `npm run build` | Production bundle; deploys to Vercel with `api/` as functions |

<details>
<summary><b>Project structure</b></summary>

<br/>

```
api/
├── llm.js                 OpenAI relay; holds the key server-side
└── proxy.js               GET relay for PubChem, ClinicalTrials, DisGeNET
scripts/
└── build-network.mjs      OmniPath + DoRothEA + CollecTRI → public/omnipath.json
benchmark/                 sign-flip and clinical-outcome benchmarks (isolated; shares only src/types.ts)
src/
├── types.ts               the frozen contract: vocabulary and arithmetic
├── engine/                pure: no network, no LLM
│   ├── paths.ts           bounded path enumeration with reachability pruning
│   ├── solve.ts           CompiledClaim → Tier1Result
│   ├── explain.ts         template verdict sentences
│   ├── select.ts          which cross edges are groundable, ranked
│   ├── network.js         loads the committed network
│   ├── tier4.js           mock assay estimates
│   └── pipeline.js        compile → solve → annotate, streamed
├── api/
│   ├── compile.js         the LLM's only job: emit a CompiledClaim
│   ├── offlineClaims.js   hand-verified drug-target signs for offline compiling
│   ├── score.js           the old confidence score, kept for contrast
│   ├── trials.js          Tier 3 prior art
│   ├── llm.js             decomposition into graph nodes
│   ├── pubchem.js         PubChem name → CID and compound view
│   ├── parsePubChem.js    PUG View section-tree parser
│   └── disgenet.js        gene-disease associations
├── components/            BioGraph, SplitView, MergedView, ReceiptPanel, SignChain, LadderRail …
└── ui/verdict.js          one definition of what each verdict looks like
```

</details>

## Limitations

- **A verdict is only as good as OmniPath.** A thinly curated gene returns `UNDETERMINED` because the database is thin there, not because the biology is unknown.
- **Protein complexes are dropped.** 75,716 interaction rows have a complex at one end; walking them correctly means modelling how a signal enters and leaves a complex. Pathways that route only through a complex are invisible (metformin → AMPK is one).
- **One edge per chain comes from a model.** The drug-to-target sign is extracted by gpt-4o-mini; the receipt's Audit section names it and shows its source span.
- **Shortest routes and the evidence floor are choices.** They make verdicts decisive, and they also hide real but longer or thinly published mechanisms.
- **Directional claims only.** "Gene *G* is elevated in disease *E*" summarises a tissue, timepoint and population that the solver does not model.
- **Tier 4 is a mock.** Every assay, price and duration in `src/engine/tier4.js` was typed by hand; `isMock` is `true` on every record.
- **Nothing here is medical advice**, and no output is evidence that a drug works.

## Where this goes

Drug repurposing is the first domain, not the only one. Replace PubChem with a materials database or DisGeNET with a reaction atlas, and the same loop applies: a model conjectures across domains, a compiler makes each conjecture falsifiable, and a deterministic check tries to break it. Close the loop with automated experiments and you get a system that proposes, tests and keeps only what survives, which is how science has always worked, run at machine speed.

## License

[MIT](LICENSE)
