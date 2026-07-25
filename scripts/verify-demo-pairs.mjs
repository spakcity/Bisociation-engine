// Demo-pair reconnaissance. Not shipped, not imported by the app.
//
// v1 finding: unconstrained BFS to depth 4 returns CONTESTED for every pair,
// because a network with 61k signed edges contains a path supporting almost
// any sign. The 200-path cap was also hit every time, which made
// consistencyFraction an artifact of enumeration order rather than biology.
//
// v2 tests the fix: enumerate only the SHORTEST signed route, and only over
// edges with enough supporting references. The claim being tested is
// "the mechanism is the shortest well-supported route", not "some route exists".

import { readFileSync } from 'node:fs';

const net = JSON.parse(readFileSync(new URL('../public/omnipath.json', import.meta.url), 'utf8'));

const requiredSign = (direction) => (direction === 'UP' ? -1 : 1);

/** Outgoing edges that clear the evidence floor. */
function edgesFrom(node, minRefs) {
  return (net[node] ?? []).filter(([, , nRefs]) => nRefs >= minRefs);
}

/** Shortest hop count from source to sink, or null. */
function shortestDistance(source, sink, minRefs, maxDepth) {
  if (source === sink) return 0;
  let frontier = new Set([source]);
  const seen = new Set([source]);

  for (let depth = 1; depth <= maxDepth; depth++) {
    const next = new Set();
    for (const node of frontier) {
      for (const [to] of edgesFrom(node, minRefs)) {
        if (to === sink) return depth;
        if (seen.has(to)) continue;
        seen.add(to);
        next.add(to);
      }
    }
    if (next.size === 0) return null;
    frontier = next;
  }
  return null;
}

/** All simple paths of exactly `length` hops. */
function pathsOfLength(source, sink, length, minRefs) {
  const out = [];
  const walk = (node, steps, visited) => {
    if (steps.length === length) {
      if (node === sink) out.push(steps);
      return;
    }
    for (const [to, sign, nRefs, pmids] of edgesFrom(node, minRefs)) {
      if (visited.has(to)) continue;
      // Only the final hop may land on the sink.
      if (to === sink && steps.length !== length - 1) continue;
      visited.add(to);
      walk(to, [...steps, { from: node, to, sign, nRefs, pmids }], visited);
      visited.delete(to);
    }
  };
  walk(source, [], new Set([source]));
  return out;
}

function solve(claim, { minRefs, maxDepth }) {
  if (!Object.hasOwn(net, claim.target)) return { verdict: 'NO_TARGET' };

  const d = shortestDistance(claim.target, claim.diseaseGene, minRefs, maxDepth);
  if (d == null) return { verdict: 'UNDETERMINED', depth: null, total: 0 };

  const required = requiredSign(claim.diseaseDirection);
  const paths = pathsOfLength(claim.target, claim.diseaseGene, d, minRefs);

  let consistent = 0;
  let refuted = 0;
  let undetermined = 0;

  for (const steps of paths) {
    let netSign = claim.drugEffectOnTarget;
    for (const s of steps) netSign *= s.sign;
    if (netSign === 0) undetermined++;
    else if (netSign === required) consistent++;
    else refuted++;
  }

  let verdict;
  if (consistent > 0 && refuted > 0) verdict = 'CONTESTED';
  else if (refuted > 0) verdict = 'REFUTED';
  else if (consistent > 0) verdict = 'CONSISTENT';
  else verdict = 'UNDETERMINED';

  return {
    verdict,
    depth: d,
    total: paths.length,
    consistent,
    refuted,
    undetermined,
    fraction: consistent + refuted === 0 ? null : consistent / (consistent + refuted),
  };
}

const CASES = [
  {
    drug: 'Tofacitinib',
    target: 'JAK2',
    drugEffectOnTarget: -1,
    diseaseGenes: ['STAT3', 'STAT1', 'TNF', 'IL6', 'IL17A', 'MMP3', 'CXCL8', 'PTGS2', 'NFKB1', 'RELA'],
  },
  {
    drug: 'Sirolimus',
    target: 'MTOR',
    drugEffectOnTarget: -1,
    diseaseGenes: ['MYC', 'CCND1', 'HIF1A', 'VEGFA', 'RPS6KB1', 'BCL2', 'CDK4', 'SREBF1', 'STAT3'],
  },
  {
    drug: 'Imatinib',
    target: 'ABL1',
    drugEffectOnTarget: -1,
    diseaseGenes: ['MYC', 'CCND1', 'BCL2', 'CRKL', 'STAT5A', 'JUN', 'PIM1', 'CDKN1A', 'BCL2L1'],
  },
  {
    drug: 'Dexamethasone',
    target: 'NR3C1',
    drugEffectOnTarget: 1,
    diseaseGenes: ['RELA', 'NFKB1', 'TNF', 'IL6', 'PTGS2', 'CXCL8', 'IL1B', 'IL2', 'ICAM1'],
  },
];

const CONFIGS = [
  { label: 'shortest-only, minRefs 1, depth<=3', minRefs: 1, maxDepth: 3 },
  { label: 'shortest-only, minRefs 3, depth<=3', minRefs: 3, maxDepth: 3 },
  { label: 'shortest-only, minRefs 5, depth<=3', minRefs: 5, maxDepth: 3 },
];

for (const config of CONFIGS) {
  console.log(`\n\n${'#'.repeat(74)}`);
  console.log(`# ${config.label}`);
  console.log(`${'#'.repeat(74)}`);

  const overall = {};

  for (const c of CASES) {
    console.log(`\n  ${c.drug} → ${c.target}`);
    for (const gene of c.diseaseGenes) {
      const r = solve(
        {
          target: c.target,
          drugEffectOnTarget: c.drugEffectOnTarget,
          diseaseGene: gene,
          diseaseDirection: 'UP',
        },
        config,
      );
      overall[r.verdict] = (overall[r.verdict] ?? 0) + 1;

      const frac = r.fraction == null ? '  —' : `${String(Math.round(r.fraction * 100)).padStart(3)}%`;
      const detail =
        r.total === 0
          ? 'no route'
          : `hops=${r.depth}  paths=${String(r.total).padStart(3)}  C=${String(r.consistent).padStart(3)} R=${String(r.refuted).padStart(3)} U=${String(r.undetermined).padStart(2)}  ${frac}`;
      console.log(`    ${gene.padEnd(9)} ${r.verdict.padEnd(13)} ${detail}`);
    }
  }

  console.log(`\n  SPREAD: ${JSON.stringify(overall)}`);
}
