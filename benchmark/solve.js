/**
 * Enumerates signed paths and returns a Tier1Result.
 *
 * Pure. No network, no LLM, no randomness, no clock. Given the same claim and
 * the same network this returns byte-identical output forever, which is the
 * property the determinism strip measures.
 *
 * Deliberately private to the benchmark: it shares no code with the product's
 * solver except the arithmetic in src/types.ts, so the two cannot disagree
 * about what a sign product means.
 */

import {
  MAX_EXPLANATION_CHARS,
  MAX_PATHS_ENUMERATED,
  MAX_PATHS_RETAINED,
  MAX_PATH_DEPTH,
  classifyNetSign,
  consistencyFraction,
  multiplySigns,
  requiredSign,
  verdictFromCounts,
} from '../src/types.ts';

/** Which way a net sign pushes the disease gene. */
function directionWord(sign) {
  return sign === 1 ? 'up' : 'down';
}

function truncate(s) {
  return s.length <= MAX_EXPLANATION_CHARS ? s : `${s.slice(0, MAX_EXPLANATION_CHARS - 1)}…`;
}

/**
 * All simple paths from `start` to `goal` with at most MAX_PATH_DEPTH edges.
 *
 * Depth-first with an explicit stack. Nodes are marked on the way down and
 * unmarked on the way back up, so a node may appear in many paths but never
 * twice in one — without that, sign products could loop a node to launder a
 * refutation into agreement.
 */
function enumeratePaths(net, start, goal) {
  // The drug already acts directly on the disease gene. One path, no steps.
  if (start === goal) return { paths: [[]], truncated: false };

  const paths = [];
  const onPath = new Set([start]);
  const steps = [];
  let truncated = false;

  const walk = (node) => {
    if (truncated) return;

    const edges = net[node];
    if (!edges) return;

    for (const [target, sign, nRefs, pmids] of edges) {
      if (onPath.has(target)) continue;

      steps.push({
        from: node,
        to: target,
        sign,
        nRefs,
        pmids: pmids ? pmids.split(',').filter(Boolean) : [],
      });

      if (target === goal) {
        paths.push(steps.slice());
        if (paths.length >= MAX_PATHS_ENUMERATED) truncated = true;
      } else if (steps.length < MAX_PATH_DEPTH) {
        onPath.add(target);
        walk(target);
        onPath.delete(target);
      }

      steps.pop();
      if (truncated) return;
    }
  };

  walk(start);
  return { paths, truncated };
}

function scorePath(steps, drugEffectOnTarget, required) {
  const netSign = multiplySigns([drugEffectOnTarget, ...steps.map((s) => s.sign)]);
  return {
    steps,
    netSign,
    status: classifyNetSign(netSign, required),
    minRefs: steps.length === 0 ? 0 : Math.min(...steps.map((s) => s.nRefs)),
  };
}

function explain({
  verdict,
  target,
  diseaseGene,
  consistentCount,
  refutedCount,
  undeterminedCount,
  required,
}) {
  const decisive = consistentCount + refutedCount;
  const need = directionWord(required);
  const wrong = directionWord(-required);

  if (verdict === 'UNDETERMINED') {
    if (undeterminedCount === 0) {
      return truncate(`No signed path from ${target} to ${diseaseGene} within ${MAX_PATH_DEPTH} steps.`);
    }
    return truncate(`${undeterminedCount} paths ${target}→${diseaseGene}, every one crosses an unknown edge.`);
  }
  if (verdict === 'REFUTED') {
    return truncate(`${refutedCount} of ${decisive} paths push ${diseaseGene} ${wrong}; disease requires ${need}.`);
  }
  if (verdict === 'CONSISTENT') {
    return truncate(`${consistentCount} of ${decisive} paths push ${diseaseGene} ${need}, as required.`);
  }
  return truncate(`${consistentCount} of ${decisive} paths push ${diseaseGene} ${need}, ${refutedCount} push ${wrong}.`);
}

/**
 * @param {import('../src/types.ts').CompiledClaim} claim
 * @param {import('../src/types.ts').SignedNetwork} net
 * @returns {import('../src/types.ts').Tier1Result}
 */
export function solve(claim, net) {
  const required = requiredSign(claim.diseaseDirection);
  const { paths: raw, truncated } = enumeratePaths(net, claim.target, claim.diseaseGene);

  const scored = raw.map((steps) => scorePath(steps, claim.drugEffectOnTarget, required));

  let consistentCount = 0;
  let refutedCount = 0;
  let undeterminedCount = 0;
  for (const path of scored) {
    if (path.status === 'CONSISTENT') consistentCount++;
    else if (path.status === 'REFUTED') refutedCount++;
    else undeterminedCount++;
  }

  const verdict = verdictFromCounts(consistentCount, refutedCount);

  // Rank by weakest link: a chain is only as citable as its thinnest edge.
  const retained = scored
    .slice()
    .sort((a, b) => b.minRefs - a.minRefs || a.steps.length - b.steps.length)
    .slice(0, MAX_PATHS_RETAINED);

  return {
    verdict,
    requiredSign: required,
    consistencyFraction: consistencyFraction(consistentCount, refutedCount),
    consistentCount,
    refutedCount,
    undeterminedCount,
    totalPathsFound: scored.length,
    truncated,
    paths: retained,
    explanation: explain({
      verdict,
      target: claim.target,
      diseaseGene: claim.diseaseGene,
      consistentCount,
      refutedCount,
      undeterminedCount,
      required,
    }),
  };
}
