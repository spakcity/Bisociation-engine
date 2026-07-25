import { describe, expect, it } from 'vitest'
import { enumeratePaths, enumerateShortestPaths } from './paths'
import { MIN_EDGE_REFS, type SignedNetwork } from '../types'

/**
 * Terse network literal: 'A>B:+' is an activating edge, 'A>B:+:2' sets nRefs.
 * Edges default to well-supported so a test has to opt in to the evidence floor.
 */
function net(spec: string[]): SignedNetwork {
  const out: SignedNetwork = {}
  for (const entry of spec) {
    const [pair, sign, refs] = entry.split(':')
    const [from, to] = pair.split('>')
    const nRefs = refs == null ? MIN_EDGE_REFS : Number(refs)
    ;(out[from] ??= []).push([to, sign === '+' ? 1 : sign === '-' ? -1 : 0, nRefs, '111'])
  }
  return out
}

const symbols = (path: { from: string; to: string }[]) =>
  path.length === 0 ? '' : [path[0].from, ...path.map((s) => s.to)].join('>')

describe('enumeratePaths', () => {
  it('finds a single hop', () => {
    const { paths, truncated } = enumeratePaths(net(['A>B:+']), 'A', 'B')
    expect(paths.map(symbols)).toEqual(['A>B'])
    expect(truncated).toBe(false)
  })

  it('returns one empty path when target equals source', () => {
    const { paths } = enumeratePaths(net(['A>B:+']), 'A', 'A')
    expect(paths).toEqual([[]])
  })

  it('returns no paths when the target is unreachable', () => {
    const { paths, truncated } = enumeratePaths(net(['A>B:+', 'C>D:+']), 'A', 'D')
    expect(paths).toEqual([])
    expect(truncated).toBe(false)
  })

  it('returns no paths when the source is absent from the network', () => {
    expect(enumeratePaths(net(['A>B:+']), 'ZZZ', 'B').paths).toEqual([])
  })

  it('enumerates every distinct route, not just the shortest', () => {
    const graph = net(['A>B:+', 'B>D:+', 'A>C:+', 'C>D:+', 'A>D:-'])
    const found = enumeratePaths(graph, 'A', 'D').paths.map(symbols)
    expect(found.sort()).toEqual(['A>B>D', 'A>C>D', 'A>D'])
  })

  it('carries sign, nRefs and pmids onto each step', () => {
    const graph: SignedNetwork = { A: [['B', -1, 42, '1,2,3']] }
    const [path] = enumeratePaths(graph, 'A', 'B').paths
    expect(path[0]).toEqual({ from: 'A', to: 'B', sign: -1, nRefs: 42, pmids: ['1', '2', '3'] })
  })

  it('yields an empty pmid list rather than [""] when references are absent', () => {
    const graph: SignedNetwork = { A: [['B', 1, MIN_EDGE_REFS, '']] }
    expect(enumeratePaths(graph, 'A', 'B').paths[0][0].pmids).toEqual([])
  })

  it('refuses to traverse edges below the evidence floor', () => {
    // A thinly cited edge is not merely down-ranked, it is not walked at all,
    // because thousands of single-publication edges are what let the network
    // reach anything from anything.
    const thin = net([`A>B:+:${MIN_EDGE_REFS - 1}`])
    expect(enumeratePaths(thin, 'A', 'B').paths).toEqual([])

    const supported = net([`A>B:+:${MIN_EDGE_REFS}`])
    expect(enumeratePaths(supported, 'A', 'B').paths).toHaveLength(1)
  })

  it('routes around a thin edge to find a longer well-supported path', () => {
    // The floor changes which route is shortest, not just which are counted.
    const graph = net(['A>C:+:1', 'A>B:+:9', 'B>C:+:9'])
    const { paths, hops } = enumerateShortestPaths(graph, 'A', 'C')
    expect(hops).toBe(2)
    expect(paths).toHaveLength(1)
    expect(paths[0].map((s) => s.to)).toEqual(['B', 'C'])
  })

  it('respects the depth cap', () => {
    const chain = net(['A>B:+', 'B>C:+', 'C>D:+', 'D>E:+', 'E>F:+'])
    expect(enumeratePaths(chain, 'A', 'E', 4).paths.map(symbols)).toEqual(['A>B>C>D>E'])
    // F is five hops away, one beyond the budget.
    expect(enumeratePaths(chain, 'A', 'F', 4).paths).toEqual([])
  })

  it('never revisits a node within one path', () => {
    const cyclic = net(['A>B:+', 'B>A:+', 'B>C:+'])
    const found = enumeratePaths(cyclic, 'A', 'C').paths.map(symbols)
    expect(found).toEqual(['A>B>C'])
  })

  it('flags truncation once the path cap is hit', () => {
    // Ten parallel two-hop routes A -> Mn -> Z, capped at 4.
    const spec: string[] = []
    for (let i = 0; i < 10; i++) spec.push(`A>M${i}:+`, `M${i}>Z:+`)
    const { paths, truncated } = enumeratePaths(net(spec), 'A', 'Z', 4, 4)
    expect(paths).toHaveLength(4)
    expect(truncated).toBe(true)
  })

  it('is deterministic across repeated runs', () => {
    const graph = net(['A>B:+', 'A>C:-', 'B>D:+', 'C>D:+', 'B>C:+'])
    const once = JSON.stringify(enumeratePaths(graph, 'A', 'D').paths)
    const twice = JSON.stringify(enumeratePaths(graph, 'A', 'D').paths)
    expect(once).toBe(twice)
  })

  it('stays fast when a hub cannot reach the target', () => {
    // A fans into a 700-edge hub whose neighbourhood is a dead end for Z.
    const spec = ['A>HUB:+']
    for (let i = 0; i < 700; i++) spec.push(`HUB>N${i}:+`, `N${i}>HUB:+`)
    const graph = net(spec)
    graph.Z = []

    const started = Date.now()
    expect(enumeratePaths(graph, 'A', 'Z').paths).toEqual([])
    expect(Date.now() - started).toBeLessThan(150)
  })
})
