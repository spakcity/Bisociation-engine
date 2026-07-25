// Path enumeration over the signed network. Pure: no network, no LLM, no
// randomness, no clock. Given the same claim and the same omnipath.json this
// returns the same paths in the same order, forever.
//
// This file finds paths. It does not judge them — the arithmetic that turns a
// path into a verdict lives in src/types.ts so the product and the benchmark
// cannot drift apart.

import {
  MAX_PATH_DEPTH,
  MAX_PATHS_ENUMERATED,
  MIN_EDGE_REFS,
  type EdgeTuple,
  type PathStep,
  type SignedNetwork,
} from '../types'

export interface EnumerationResult {
  /** Each path as an ordered list of steps. A zero-step path means from === to. */
  paths: PathStep[][]
  /** True when enumeration stopped early at a cap. */
  truncated: boolean
  /** Hops in the shortest route, or null when none exists within the depth budget. */
  hops: number | null
}

/**
 * Outgoing edges that clear the contract's evidence floor.
 *
 * Applied here rather than at the call sites so the floor governs reachability
 * as well as traversal: a route is only "shortest" among routes the solver would
 * actually walk. A single-publication interaction is not enough to carry a
 * verdict, and thousands of them are what let the network reach anything from
 * anything.
 */
function usableEdges(net: SignedNetwork, node: string): EdgeTuple[] {
  const edges = net[node]
  if (edges == null) return []
  return edges.filter((e) => e[2] >= MIN_EDGE_REFS)
}

function toStep(from: string, edge: EdgeTuple): PathStep {
  const [to, sign, nRefs, pmids] = edge
  return {
    from,
    to,
    sign,
    nRefs,
    pmids: pmids.length === 0 ? [] : pmids.split(','),
  }
}

/**
 * Reverse adjacency, memoised per network object.
 *
 * Cached because a single Compile pass calls the solver a dozen times against
 * the same 61,000-edge network, and inverting it each time would dominate the
 * runtime. Keyed weakly so a swapped network is not held alive.
 */
const reverseIndexCache = new WeakMap<SignedNetwork, Map<string, string[]>>()

function reverseIndex(net: SignedNetwork): Map<string, string[]> {
  const cached = reverseIndexCache.get(net)
  if (cached != null) return cached

  const reverse = new Map<string, string[]>()
  for (const from of Object.keys(net)) {
    for (const edge of usableEdges(net, from)) {
      const list = reverse.get(edge[0])
      if (list == null) reverse.set(edge[0], [from])
      else list.push(from)
    }
  }
  reverseIndexCache.set(net, reverse)
  return reverse
}

/**
 * Fewest edges from each node to `target`, for nodes within `maxDepth`.
 *
 * This is what makes enumeration tractable. A forward-only search through a hub
 * like RELA, which has 662 outgoing edges, explores tens of millions of dead
 * ends before concluding the target is unreachable. Knowing each node's
 * remaining distance lets the walk refuse any step that cannot possibly arrive
 * in the depth budget, which is also why an UNDETERMINED verdict returns as
 * fast as a CONSISTENT one.
 */
function distancesToTarget(
  net: SignedNetwork,
  target: string,
  maxDepth: number,
): Map<string, number> {
  const reverse = reverseIndex(net)
  const dist = new Map<string, number>([[target, 0]])
  let frontier = [target]

  for (let d = 1; d <= maxDepth; d++) {
    const next: string[] = []
    for (const node of frontier) {
      for (const predecessor of reverse.get(node) ?? []) {
        if (dist.has(predecessor)) continue
        dist.set(predecessor, d)
        next.push(predecessor)
      }
    }
    if (next.length === 0) break
    frontier = next
  }

  return dist
}

/**
 * Every simple path from `from` to `to` up to `maxDepth` edges long.
 *
 * Depth-first rather than breadth-first: the goal is to enumerate whole paths
 * and multiply their signs, not to find the shortest one. A long path refutes a
 * claim exactly as well as a short one, and a BFS frontier would hold far more
 * partial paths than a DFS stack at the same depth.
 *
 * `visited` enforces simple paths. Without it a cycle A to B to A would produce
 * unbounded sign products, and re-treading an edge is not new evidence.
 */
export function enumeratePaths(
  net: SignedNetwork,
  from: string,
  to: string,
  maxDepth: number = MAX_PATH_DEPTH,
  maxPaths: number = MAX_PATHS_ENUMERATED,
): EnumerationResult {
  // The drug already acts directly on the disease gene, so there is no network
  // hop to make and the claim's own sign is the entire chain. Not a degenerate
  // case: imatinib acting on ABL1 in CML is exactly this.
  if (from === to) {
    return { paths: [[]], truncated: false, hops: 0 }
  }

  const dist = distancesToTarget(net, to, maxDepth)
  const fromDist = dist.get(from)
  if (fromDist == null || fromDist > maxDepth) {
    return { paths: [], truncated: false, hops: null }
  }

  const paths: PathStep[][] = []
  const visited = new Set<string>([from])
  const stack: PathStep[] = []
  let truncated = false

  const walk = (node: string): void => {
    for (const edge of usableEdges(net, node)) {
      if (truncated) return

      const next = edge[0]
      if (visited.has(next)) continue

      // Budget after taking this edge. Refuse steps that cannot arrive in time.
      const remaining = maxDepth - stack.length - 1
      if (next !== to) {
        const d = dist.get(next)
        if (d == null || d > remaining) continue
      }

      stack.push(toStep(node, edge))

      if (next === to) {
        paths.push([...stack])
        if (paths.length >= maxPaths) truncated = true
      } else {
        visited.add(next)
        walk(next)
        visited.delete(next)
      }

      stack.pop()
    }
  }

  walk(from)
  return { paths, truncated, hops: fromDist }
}

/**
 * Only the shortest routes from `from` to `to`.
 *
 * This is what the verdict is computed over, and the reason is empirical: over
 * 61,000 signed edges, enumerating every route up to three hops finds paths of
 * both signs for almost any pair, so nearly everything came out CONTESTED at
 * around 55% and the verdict carried no information. The shortest route is also
 * the more defensible claim — a three-hop detour through a transcriptional hub
 * is not the mechanism anyone is actually asserting.
 *
 * Exact rather than filtered. Every step must land on a node strictly one hop
 * closer to the target, which enumerates shortest paths directly. Two
 * consequences fall out: no `visited` set is needed, because a strictly
 * decreasing distance cannot revisit a node; and the path cap can no longer bias
 * the result, which it would if we enumerated depth-first and kept the short
 * ones, since depth-first finds long paths first.
 */
export function enumerateShortestPaths(
  net: SignedNetwork,
  from: string,
  to: string,
  maxDepth: number = MAX_PATH_DEPTH,
  maxPaths: number = MAX_PATHS_ENUMERATED,
): EnumerationResult {
  if (from === to) {
    return { paths: [[]], truncated: false, hops: 0 }
  }

  const dist = distancesToTarget(net, to, maxDepth)
  const hops = dist.get(from)
  if (hops == null || hops > maxDepth) {
    return { paths: [], truncated: false, hops: null }
  }

  const paths: PathStep[][] = []
  const stack: PathStep[] = []
  let truncated = false

  const walk = (node: string, remaining: number): void => {
    for (const edge of usableEdges(net, node)) {
      if (truncated) return

      const next = edge[0]
      if (dist.get(next) !== remaining - 1) continue

      stack.push(toStep(node, edge))

      if (next === to) {
        paths.push([...stack])
        if (paths.length >= maxPaths) truncated = true
      } else {
        walk(next, remaining - 1)
      }

      stack.pop()
    }
  }

  walk(from, hops)
  return { paths, truncated, hops }
}
