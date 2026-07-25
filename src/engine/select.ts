// Which cross-edges become hypotheses.
//
// Six to ten nodes per side is up to a hundred cross edges, and compiling every
// one would be a hundred LLM calls for a graph nobody can read. Compilability is
// the selection rule: an edge whose two endpoints cannot be grounded in the
// network is not a hypothesis, because there is nothing to check.
//
// Rejected edges are not deleted. They stay on screen in slate with the reason
// attached, so the count of what could not be tested stays visible.

import {
  MAX_COMPILED_HYPOTHESES,
  makeLinkId,
  outDegree,
  resolveSymbol,
  type CandidatePair,
  type CompileStatus,
  type GraphNode,
  type LinkId,
  type SignedNetwork,
} from '../types'

export interface RejectedPair {
  linkId: LinkId
  status: Extract<CompileStatus, 'UNRESOLVED_TARGET' | 'UNRESOLVED_DISEASE_GENE'>
  message: string
}

export interface SelectionResult {
  candidates: CandidatePair[]
  rejected: RejectedPair[]
  /** Candidates that resolved but fell outside MAX_COMPILED_HYPOTHESES. */
  deferredCount: number
}

/**
 * Hand-verified aliases for the demo pairs only.
 *
 * Deliberately tiny and deliberately not fuzzy. String distance would map STAT3
 * onto STAT5B and every number downstream would become unfalsifiable, which is
 * the exact failure this project exists to argue against.
 *
 * Keys must already be in normalizeSymbol() form — uppercase with whitespace
 * removed — because that is what resolveSymbol looks up. A key containing a
 * space silently never matches.
 */
export const DEMO_ALIASES: Record<string, string> = {
  JANUSKINASE2: 'JAK2',
  JAK: 'JAK2',
  MAMMALIANTARGETOFRAPAMYCIN: 'MTOR',
  MTORC1: 'MTOR',
  MTORC2: 'MTOR',
  GLUCOCORTICOIDRECEPTOR: 'NR3C1',
  NFKB: 'RELA',
  'NF-KB': 'RELA',
  NFKAPPAB: 'RELA',
  P65: 'RELA',
  'BCR-ABL': 'ABL1',
  BCRABL: 'ABL1',
  TUMORNECROSISFACTOR: 'TNF',
  'TNF-ALPHA': 'TNF',
  TNFALPHA: 'TNF',
  INTERLEUKIN6: 'IL6',
  'INTERLEUKIN-6': 'IL6',
}

/**
 * Rank resolvable drug-node to disease-node pairs, densest neighbourhoods first.
 *
 * Out-degree is a proxy for how much signed evidence surrounds a gene, and the
 * product of the two degrees favours pairs with a real chance of a path between
 * them. Ranking by anything derived from the claim's plausibility would put a
 * judgement back in front of the verifier.
 */
export function selectCandidates(
  drugNodes: GraphNode[],
  diseaseNodes: GraphNode[],
  net: SignedNetwork,
  limit: number = MAX_COMPILED_HYPOTHESES,
): SelectionResult {
  const resolvedDrug = drugNodes.map((node) => ({
    node,
    resolution: resolveSymbol(node.symbol, net, DEMO_ALIASES),
  }))
  const resolvedDisease = diseaseNodes.map((node) => ({
    node,
    resolution: resolveSymbol(node.symbol, net, DEMO_ALIASES),
  }))

  const candidates: CandidatePair[] = []
  const rejected: RejectedPair[] = []

  for (const drug of resolvedDrug) {
    for (const disease of resolvedDisease) {
      const linkId = makeLinkId(drug.node.id, disease.node.id)

      if (!drug.resolution.ok) {
        rejected.push({
          linkId,
          status: 'UNRESOLVED_TARGET',
          message: describe(drug.node, drug.resolution.reason, 'drug target'),
        })
        continue
      }
      if (!disease.resolution.ok) {
        rejected.push({
          linkId,
          status: 'UNRESOLVED_DISEASE_GENE',
          message: describe(disease.node, disease.resolution.reason, 'disease gene'),
        })
        continue
      }

      const targetDegree = outDegree(net, drug.resolution.symbol)
      const diseaseGeneDegree = outDegree(net, disease.resolution.symbol)

      candidates.push({
        linkId,
        targetSymbol: drug.resolution.symbol,
        diseaseGeneSymbol: disease.resolution.symbol,
        targetDegree,
        diseaseGeneDegree,
        rankScore: targetDegree * diseaseGeneDegree,
      })
    }
  }

  // A gene with no outgoing edges can start no path, so the product is zero and
  // it sorts last. linkId breaks ties to keep selection deterministic.
  candidates.sort((a, b) => b.rankScore - a.rankScore || a.linkId.localeCompare(b.linkId))

  return {
    candidates: candidates.slice(0, limit),
    rejected,
    deferredCount: Math.max(0, candidates.length - limit),
  }
}

function describe(node: GraphNode, reason: 'MISSING' | 'NOT_IN_NETWORK', role: string): string {
  if (reason === 'MISSING') {
    return `No ${role} gene proposed for "${node.label}".`
  }
  return `${node.symbol} is not in the signed network; no ${role} to test.`
}
