/**
 * node --test benchmark/solve.test.mjs
 *
 * Every path here is short enough to verify by hand. If a test needs a
 * comment explaining why the arithmetic works, the test is too big.
 */

import assert from 'node:assert/strict';
import test from 'node:test';

import { MAX_EXPLANATION_CHARS, MAX_PATH_DEPTH, MIN_EDGE_REFS } from '../src/types.ts';
import { solve } from './solve.js';

/** @param {Array<[string, string, number, number]>} edges */
function net(edges) {
  const out = {};
  for (const [from, to, sign, nRefs] of edges) {
    (out[from] ??= []).push([to, sign, nRefs, '111,222']);
    out[to] ??= [];
  }
  return out;
}

function claim(over = {}) {
  return {
    drug: 'testdrug',
    disease: 'testdisease',
    target: 'A',
    drugEffectOnTarget: -1,
    diseaseGene: 'C',
    diseaseDirection: 'UP',
    ...over,
  };
}

test('agreeing chain is CONSISTENT', () => {
  // Gene is UP in disease, so therapy must push it DOWN: required = -1.
  // Drug inhibits A, A activates B, B activates C  ->  -1 x +1 x +1 = -1.
  const r = solve(claim(), net([['A', 'B', 1, 9], ['B', 'C', 1, 4]]));
  assert.equal(r.verdict, 'CONSISTENT');
  assert.equal(r.requiredSign, -1);
  assert.equal(r.consistentCount, 1);
  assert.equal(r.consistencyFraction, 1);
});

test('inverting the drug effect flips the verdict to REFUTED', () => {
  const n = net([['A', 'B', 1, 9], ['B', 'C', 1, 4]]);
  const r = solve(claim({ drugEffectOnTarget: 1 }), n);
  assert.equal(r.verdict, 'REFUTED');
  assert.equal(r.refutedCount, 1);
});

test('inverting the disease direction flips the verdict to REFUTED', () => {
  const n = net([['A', 'B', 1, 9], ['B', 'C', 1, 4]]);
  const r = solve(claim({ diseaseDirection: 'DOWN' }), n);
  assert.equal(r.verdict, 'REFUTED');
  assert.equal(r.requiredSign, 1);
});

test('two inhibitions cancel', () => {
  // -1 x -1 x -1 = -1, still agrees with required -1.
  const r = solve(claim(), net([['A', 'B', -1, 3], ['B', 'C', -1, 3]]));
  assert.equal(r.verdict, 'CONSISTENT');
});

test('one unknown edge poisons the whole path', () => {
  const r = solve(claim(), net([['A', 'B', 0, 7], ['B', 'C', 1, 7]]));
  assert.equal(r.verdict, 'UNDETERMINED');
  assert.equal(r.undeterminedCount, 1);
  assert.equal(r.consistencyFraction, null, 'null, not 0 — nothing decisive was found');
});

test('disagreeing paths are CONTESTED, never averaged', () => {
  const r = solve(
    claim(),
    net([['A', 'B', 1, 5], ['B', 'C', 1, 5], ['A', 'D', 1, 5], ['D', 'C', -1, 5]]),
  );
  assert.equal(r.verdict, 'CONTESTED');
  assert.equal(r.consistentCount, 1);
  assert.equal(r.refutedCount, 1);
  assert.equal(r.consistencyFraction, 0.5);
});

test('a longer detour cannot contest a shorter mechanism', () => {
  // A -> C directly (agrees), and A -> B -> C the long way (disagrees).
  const r = solve(claim(), net([['A', 'C', 1, 5], ['A', 'B', 1, 5], ['B', 'C', -1, 5]]));
  assert.equal(r.verdict, 'CONSISTENT');
  assert.equal(r.totalPathsFound, 1);
  assert.equal(r.paths[0].steps.length, 1);
});

test('all shortest paths are counted, not just the first', () => {
  const r = solve(
    claim(),
    net([['A', 'B', 1, 5], ['B', 'C', 1, 5], ['A', 'D', 1, 5], ['D', 'C', 1, 5]]),
  );
  assert.equal(r.totalPathsFound, 2);
  assert.equal(r.consistentCount, 2);
});

test('missing route is UNDETERMINED with no paths', () => {
  const r = solve(claim(), net([['A', 'B', 1, 5]]));
  assert.equal(r.verdict, 'UNDETERMINED');
  assert.equal(r.totalPathsFound, 0);
  assert.match(r.explanation, /No signed path/);
});

test('drug acting directly on the disease gene needs no steps', () => {
  const r = solve(claim({ diseaseGene: 'A' }), net([['A', 'B', 1, 5]]));
  assert.equal(r.verdict, 'CONSISTENT');
  assert.equal(r.paths[0].steps.length, 0);
  assert.equal(r.paths[0].netSign, -1);
});

test('a node is never visited twice within one path', () => {
  const r = solve(claim(), net([['A', 'B', 1, 5], ['B', 'A', 1, 5], ['B', 'C', 1, 5]]));
  assert.equal(r.totalPathsFound, 1);
  for (const path of r.paths) {
    const seen = path.steps.map((s) => s.from);
    assert.equal(new Set(seen).size, seen.length);
  }
});

/** A -> N1 -> ... -> C using exactly `hops` edges. */
function chainOf(hops) {
  const nodes = ['A', ...Array.from({ length: hops - 1 }, (_, i) => `N${i}`), 'C'];
  return net(nodes.slice(0, -1).map((from, i) => [from, nodes[i + 1], 1, 5]));
}

test('paths at exactly the depth cap are found', () => {
  assert.equal(solve(claim(), chainOf(MAX_PATH_DEPTH)).totalPathsFound, 1);
});

test('paths one hop beyond the cap are not', () => {
  assert.equal(solve(claim(), chainOf(MAX_PATH_DEPTH + 1)).totalPathsFound, 0);
});

test('edges below the evidence floor are not traversable', () => {
  const thin = net([['A', 'B', 1, MIN_EDGE_REFS - 1], ['B', 'C', 1, 20]]);
  assert.equal(solve(claim(), thin).totalPathsFound, 0, 'the thin first hop is excluded');

  const thick = net([['A', 'B', 1, MIN_EDGE_REFS], ['B', 'C', 1, 20]]);
  assert.equal(solve(claim(), thick).totalPathsFound, 1, 'exactly at the floor is allowed');
});

test('a thin shortcut does not hide a well-evidenced longer route', () => {
  // A -> C directly but barely cited, and a two-hop route that is solid.
  const n = net([['A', 'C', -1, MIN_EDGE_REFS - 1], ['A', 'B', 1, 30], ['B', 'C', 1, 30]]);
  const r = solve(claim(), n);
  assert.equal(r.totalPathsFound, 1);
  assert.equal(r.paths[0].steps.length, 2);
  assert.equal(r.verdict, 'CONSISTENT');
});

test('paths are ranked by weakest link', () => {
  const r = solve(
    claim(),
    net([['A', 'B', 1, 3], ['B', 'C', 1, 3], ['A', 'D', 1, 40], ['D', 'C', 1, 40]]),
  );
  assert.equal(r.paths[0].minRefs, 40);
});

test('explanation stays within the one-line budget', () => {
  const r = solve(claim(), net([['A', 'B', 1, 5], ['B', 'C', 1, 5]]));
  assert.ok(r.explanation.length <= MAX_EXPLANATION_CHARS, r.explanation);
});

test('repeated runs are byte-identical', () => {
  const n = net([['A', 'B', 1, 5], ['B', 'C', -1, 5], ['A', 'C', 1, 9]]);
  const first = JSON.stringify(solve(claim(), n));
  for (let i = 0; i < 20; i++) {
    assert.equal(JSON.stringify(solve(claim(), n)), first);
  }
});
