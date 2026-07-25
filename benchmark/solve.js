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
  MIN_EDGE_REFS,
  classifyNetSign,
  consistencyFraction,
  multiplySigns,
  requiredSign,
  verdictFromCounts,
} from '../src/types.ts';

/**
 * Traversable edges only.
 *
 * The depth cap and the evidence floor both come from the frozen contract
 * rather than from constants of the benchmark's own, so this measures the rule
 * the product actually ships. Diverging here would produce a number that
 * describes nothing anyone can run.
 */
function usableEdges(net, node) {
  const edges = net[node];
  if (!edges) return [];
  return edges.filter((e) => e[2] >= MIN_EDGE_REFS);
}

/** Which way a net sign pushes the disease gene. */
function directionWord(sign) {
  return sign === 1 ? 'up' : 'down';
}

function truncate(s) {
  return s.length <= MAX_EXPLANATION_CHARS ? s : `${s.slice(0, MAX_EXPLANATION_CHARS - 1)}…`;
}

/**
 * Fewest edges from `start` to `goal`, or -1 beyond MAX_PATH_DEPTH.
 */
function shortestDepth(net, start, goal) {
  if (start === goal) return 0;

  let frontier = [start];
  const seen = new Set([start]);

  for (let depth = 1; depth <= MAX_PATH_DEPTH; depth++) {
    const next = [];
    for (const node of frontier) {
      for (const [target] of usableEdges(net, node)) {
        if (target === goal) return depth;
        if (seen.has(target)) continue;
        seen.add(target);
        next.push(target);
      }
    }
    if (next.length === 0) break;
    frontier = next;
  }

  return -1;
}

/**
 * Every simple path from `start` to `goal` of exactly `depth` edges.
 *
 * Only the shortest paths count. Enumerating everything up to depth 4 sounds
 * more thorough but is worse: a signalling network is scale-free, so by the
 * third hop almost any gene reaches almost any other through some hub, and
 * both an agreeing and a disagreeing route essentially always exist. Counting
 * those measures connectivity, not mechanism, and returns CONTESTED for
 * everything — including claims whose signs have been deliberately inverted,
 * which is precisely what this benchmark has to be able to tell apart.
 *
 * A four-hop detour is also not evidence about a one-hop mechanism. Restricting
 * to minimum length keeps the claim being tested the one the chain describes.
 *
 * Nodes are marked on the way down and unmarked on the way back up, so a node
 * may appear in many paths but never twice within one — otherwise a sign
 * product could loop a node to launder a refutation into agreement.
 */
function enumerateShortestPaths(net, start, goal, depth) {
  if (depth === 0) return { paths: [[]], truncated: false };

  const paths = [];
  const onPath = new Set([start]);
  const steps = [];
  let truncated = false;

  const walk = (node, remaining) => {
    if (truncated) return;

    for (const [target, sign, nRefs, pmids] of usableEdges(net, node)) {
      if (onPath.has(target)) continue;

      if (remaining === 1) {
        if (target !== goal) continue;
        steps.push({
          from: node,
          to: target,
          sign,
          nRefs,
          pmids: pmids ? pmids.split(',').filter(Boolean) : [],
        });
        paths.push(steps.slice());
        steps.pop();
        if (paths.length >= MAX_PATHS_ENUMERATED) {
          truncated = true;
          return;
        }
        continue;
      }

      // Reaching the goal early would be a shorter path, which by definition
      // cannot exist at this depth.
      if (target === goal) continue;

      steps.push({
        from: node,
        to: target,
        sign,
        nRefs,
        pmids: pmids ? pmids.split(',').filter(Boolean) : [],
      });
      onPath.add(target);
      walk(target, remaining - 1);
      onPath.delete(target);
      steps.pop();

      if (truncated) return;
    }
  };

  walk(start, depth);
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
  depth,
}) {
  const decisive = consistentCount + refutedCount;
  const need = directionWord(required);
  const wrong = directionWord(-required);
  const hops = `${depth} hop${depth === 1 ? '' : 's'}`;

  if (verdict === 'UNDETERMINED') {
    if (undeterminedCount === 0) {
      return truncate(`No signed path from ${target} to ${diseaseGene} within ${MAX_PATH_DEPTH} hops.`);
    }
    return truncate(`${undeterminedCount} paths at ${hops}, every one crosses an unknown edge.`);
  }
  if (verdict === 'REFUTED') {
    return truncate(`${refutedCount} of ${decisive} paths at ${hops} push ${diseaseGene} ${wrong}; needs ${need}.`);
  }
  if (verdict === 'CONSISTENT') {
    return truncate(`${consistentCount} of ${decisive} paths at ${hops} push ${diseaseGene} ${need}, as required.`);
  }
  return truncate(`At ${hops}, ${consistentCount} paths push ${diseaseGene} ${need}, ${refutedCount} push ${wrong}.`);
}

/**
 * @param {import('../src/types.ts').CompiledClaim} claim
 * @param {import('../src/types.ts').SignedNetwork} net
 * @returns {import('../src/types.ts').Tier1Result}
 */
export function solve(claim, net) {
  const required = requiredSign(claim.diseaseDirection);
  const depth = shortestDepth(net, claim.target, claim.diseaseGene);
  const { paths: raw, truncated } =
    depth === -1
      ? { paths: [], truncated: false }
      : enumerateShortestPaths(net, claim.target, claim.diseaseGene, depth);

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
      depth,
    }),
  };
}
