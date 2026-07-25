# Popper benchmark

A sign-flip ablation over 50 documented drug-disease mechanisms, published at
`/benchmark.html`.

**The claim under test:** a language model's confidence does not reliably track the
direction of a causal mechanism; sign consistency does.

Each pair is duplicated with exactly one sign inverted — either the drug's effect on its
target or the gene's direction in the disease, alternating by position. The two versions
differ by a single word, so nothing about the writing separates them. Only the
arithmetic does.

## Results

| Evaluation | gpt-4o-mini | Popper |
|---|---|---|
| Reversed mechanisms endorsed (of 50) | 30 | 1 |
| Correct mechanisms retained | 100% | 86% |
| Arm separation (AUROC) | 0.753 | 0.970 |
| Reproducibility (σ over 20 runs) | 0.30 | 0.00 |
| Abstention rate | 0% | 12% |

The model endorses at the highest threshold that still admits all 50 correct mechanisms
(≥ 7/10). The verifier applies no threshold, so it has none to tune.

## Isolation

This directory shares nothing with the product except [`src/types.ts`](../src/types.ts),
which owns the vocabulary and the arithmetic. The solver here is deliberately separate
from `src/engine/`, but it reads `MAX_PATH_DEPTH` and `MIN_EDGE_REFS` from the contract
so it measures the rule the product actually ships.

## Reproducing

Requires Node 24 or newer, which strips TypeScript natively so the scripts can import
the contract directly.

```bash
# 1. Build the signed network from OmniPath, DoRothEA and CollecTRI (~30s)
node benchmark/scripts/build-network.mjs

# 2. Score all 100 claims with gpt-4o-mini (needs a funded key)
node --env-file=.env benchmark/scripts/score-llm.mjs

# 3. Run all 100 through the solver (no key, no network)
node benchmark/scripts/run-verifier.mjs

# 4. Twenty repeats of one claim through each system
node --env-file=.env benchmark/scripts/determinism.mjs

# 5. Fold the three runs into the object the page renders
node benchmark/scripts/summarize.mjs

# Tests
node --test benchmark/solve.test.mjs
```

Steps 3 and 5 are deterministic and will reproduce the committed files byte for byte.
Step 2 will not, which is one of the results.

The key is read from `OPENAI_API_KEY`, falling back to `VITE_OPENAI_API_KEY`.

## Layout

| Path | What it is |
|---|---|
| `pairs.js` | the 50 documented mechanisms |
| `corrupt.js` | derives the sign-flipped twin for each |
| `prompt.js` | renders a claim as the prose the model is shown |
| `openai.js` | scoring client, returns null rather than guessing |
| `solve.js` | shortest-path signed solver |
| `stats.js` | mean, σ, AUROC, endorsement at full recall |
| `scripts/` | the five runnable steps above |
| `data/` | committed run artefacts; every figure on the page comes from these |
| `components/` | the page |

## Reading the numbers

`CONSISTENT` means *not yet refuted*. It is the absence of a detected contradiction,
never a positive result. The page's "What this does not prove" section is the honest
version of this paragraph and is worth more than the table above it.
