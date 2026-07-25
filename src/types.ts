// ============================================================
// POPPER — FROZEN CONTRACT
//
// Every workstream codes against this file. Do not edit without
// Israel's approval.
//
// This file owns two things and nothing else:
//   1. The vocabulary  — the words the whole system is allowed to use.
//   2. The arithmetic  — sign multiplication and verdict bucketing.
//
// Path enumeration (BFS, depth caps, ranking) lives in
// src/engine/solve.ts. Network fetching lives in scripts/. Neither
// belongs here.
//
// The arithmetic is in this file on purpose. The product compiles
// claims from an LLM; the benchmark scores 100 fixture claims. If
// each implemented "multiply the signs and compare to required"
// separately, the two could disagree, and the benchmark number
// would stop being verifiable.
// ============================================================

// ---------- Vocabulary ----------

/** activates | inhibits | unknown */
export type Sign = 1 | -1 | 0;

/** How a gene behaves IN a disease, relative to healthy tissue. */
export type Direction = 'UP' | 'DOWN';

/**
 * The only four words the interface may use for an outcome.
 * Produced by Tier 1 alone. Tiers 2 through 4 annotate, never overrule.
 *
 * UNDETERMINED means: no signed path exists between two real genes.
 * It does NOT mean "we failed to parse this." See CompileStatus.
 */
export type Verdict = 'REFUTED' | 'CONTESTED' | 'CONSISTENT' | 'UNDETERMINED';

export const VERDICTS: readonly Verdict[] = [
  'REFUTED',
  'CONTESTED',
  'CONSISTENT',
  'UNDETERMINED',
];

/** Status of a single path, not of a hypothesis. */
export type PathStatus = 'CONSISTENT' | 'REFUTED' | 'UNDETERMINED';

// ---------- Layer -1: the decomposition that already existed ----------
// Pre-existing shapes, typed here so the join from a verdict back to a
// graph edge is enforced rather than remembered.

export type NodeCategory =
  | 'mechanism'
  | 'target'
  | 'pathway'
  | 'action'
  | 'gene'
  | 'symptom';

export type Domain = 'drug' | 'disease';

export interface GraphNode {
  /** "d1", "d2", ... for drug nodes; "e1", "e2", ... for disease nodes. */
  id: string;
  label: string;
  category: NodeCategory;
  description: string;
  /**
   * HGNC symbol proposed by the LLM. UNVALIDATED — the presence of a
   * string here means the model guessed, not that the gene exists.
   * Run it through resolveSymbol() before it reaches the solver.
   */
  symbol?: string | null;
}

export interface Decomposition {
  drugNodes: GraphNode[];
  diseaseNodes: GraphNode[];
}

/** `${drugNodeId}-${diseaseNodeId}`. The join key between verdicts and graph edges. */
export type LinkId = string;

export function makeLinkId(drugNodeId: string, diseaseNodeId: string): LinkId {
  return `${drugNodeId}-${diseaseNodeId}`;
}

export interface CrossPair {
  linkId: LinkId;
  drugNodeId: string;
  drugLabel: string;
  drugDescription: string;
  diseaseNodeId: string;
  diseaseLabel: string;
  diseaseDescription: string;
}

// ---------- Layer 0: the signed network (static asset) ----------

/** One outgoing edge. Tuple form keeps the bundled JSON small. */
export type EdgeTuple = [
  target: string, // gene symbol
  sign: Sign,
  nRefs: number, // supporting publications
  pmids: string, // comma-separated, up to 3
];

/**
 * Shape of public/omnipath.json.
 * Directed: a key's array holds only its OUTGOING edges.
 * Keys are bare HGNC symbols and are the sole authority on what
 * counts as a real gene anywhere in this system.
 */
export type SignedNetwork = Record<string, EdgeTuple[]>;

/** Shape of public/omnipath.meta.json. Feeds the audit panel. */
export interface SignedNetworkMeta {
  builtAt: string;
  datasets: string[];
  nodeCount: number;
  edgeCount: number;
  /** COMPLEX: endpoints are dropped at build time. Known limitation. */
  skippedComplexEdges: number;
}

// ---------- Symbol resolution ----------
// The network validates itself. No fuzzy matching, no string distance,
// no embeddings — those silently turn STAT3 into STAT5B and make every
// downstream number uncheckable.

export type ResolvedVia = 'exact' | 'normalized' | 'alias' | 'disgenet';

export type SymbolResolution =
  | { ok: true; symbol: string; via: ResolvedVia }
  | { ok: false; proposed: string | null; reason: 'MISSING' | 'NOT_IN_NETWORK' };

export function isNetworkSymbol(net: SignedNetwork, symbol: string): boolean {
  return Object.hasOwn(net, symbol);
}

export function normalizeSymbol(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

/**
 * Ordered candidates to try against the network.
 * Hyphens are only stripped as a second guess, never first — HLA-A and
 * NKX2-1 are real symbols and must survive normalization intact.
 */
export function symbolCandidates(raw: string): string[] {
  const base = normalizeSymbol(raw);
  const out = base.includes('-') ? [base, base.replace(/-/g, '')] : [base];
  return [...new Set(out)].filter((s) => s.length > 0);
}

/**
 * @param aliases hand-verified map for the demo pairs, e.g. { 'JANUS KINASE 2': 'JAK2' }
 */
export function resolveSymbol(
  proposed: string | null | undefined,
  net: SignedNetwork,
  aliases: Record<string, string> = {},
): SymbolResolution {
  if (proposed == null || proposed.trim().length === 0) {
    return { ok: false, proposed: null, reason: 'MISSING' };
  }

  const candidates = symbolCandidates(proposed);

  for (const [i, candidate] of candidates.entries()) {
    if (isNetworkSymbol(net, candidate)) {
      return { ok: true, symbol: candidate, via: i === 0 ? 'exact' : 'normalized' };
    }
  }

  for (const candidate of candidates) {
    const aliased = aliases[candidate];
    if (aliased != null && isNetworkSymbol(net, aliased)) {
      return { ok: true, symbol: aliased, via: 'alias' };
    }
  }

  return { ok: false, proposed, reason: 'NOT_IN_NETWORK' };
}

// ---------- Layer 1: what the LLM is allowed to emit ----------

/**
 * The ONLY output the compiler LLM produces. No prose. No score.
 * Two endpoints and two directions.
 */
export interface CompiledClaim {
  drug: string;
  disease: string;
  /** Gene symbol the drug acts on. Validated against the network before use. */
  target: string;
  drugEffectOnTarget: Sign;
  diseaseGene: string;
  diseaseDirection: Direction;
  /** For the audit panel. Never for the verdict. */
  extractionNotes?: string;
  /**
   * The span of source text that justified target + drugEffectOnTarget.
   * The drug-to-target edge is the one LLM-extracted link in the chain;
   * this makes it inspectable rather than merely disclosed.
   */
  sourceQuote?: string;
}

/**
 * Why a cross-pair did or did not become a hypothesis.
 * Deliberately NOT a Verdict — a claim that never compiled was never
 * tested, and must not be counted alongside claims the network could
 * not resolve a path for.
 */
export type CompileStatus =
  | 'COMPILED'
  | 'UNRESOLVED_TARGET'
  | 'UNRESOLVED_DISEASE_GENE'
  | 'LLM_FAILED';

export interface CompileResult {
  linkId: LinkId;
  status: CompileStatus;
  claim: CompiledClaim | null;
  /** One line, shown verbatim in the UI when status !== 'COMPILED'. */
  message: string;
}

// ---------- The arithmetic ----------

/** Therapy must push the disease gene the opposite way to the disease. */
export function requiredSign(d: Direction): Exclude<Sign, 0> {
  return d === 'UP' ? -1 : 1;
}

/** Any unknown edge poisons the whole product. */
export function multiplySigns(signs: readonly Sign[]): Sign {
  let acc: Sign = 1;
  for (const s of signs) {
    if (s === 0) return 0;
    acc = (acc * s) as Sign;
  }
  return acc;
}

export function classifyNetSign(netSign: Sign, required: Sign): PathStatus {
  if (netSign === 0 || required === 0) return 'UNDETERMINED';
  return netSign === required ? 'CONSISTENT' : 'REFUTED';
}

export function verdictFromCounts(consistentCount: number, refutedCount: number): Verdict {
  if (consistentCount > 0 && refutedCount > 0) return 'CONTESTED';
  if (refutedCount > 0) return 'REFUTED';
  if (consistentCount > 0) return 'CONSISTENT';
  return 'UNDETERMINED';
}

/** Null when nothing decisive was found, never 0 — those mean different things. */
export function consistencyFraction(
  consistentCount: number,
  refutedCount: number,
): number | null {
  const decisive = consistentCount + refutedCount;
  return decisive === 0 ? null : consistentCount / decisive;
}

// ---------- Runtime guards ----------

export function isSign(v: unknown): v is Sign {
  return v === 1 || v === -1 || v === 0;
}

export function isDirection(v: unknown): v is Direction {
  return v === 'UP' || v === 'DOWN';
}

export function isVerdict(v: unknown): v is Verdict {
  return typeof v === 'string' && (VERDICTS as readonly string[]).includes(v);
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

export function isCompiledClaim(v: unknown): v is CompiledClaim {
  if (typeof v !== 'object' || v === null) return false;
  const c = v as Record<string, unknown>;
  return (
    isNonEmptyString(c.drug) &&
    isNonEmptyString(c.disease) &&
    isNonEmptyString(c.target) &&
    isNonEmptyString(c.diseaseGene) &&
    isSign(c.drugEffectOnTarget) &&
    isDirection(c.diseaseDirection)
  );
}

// ---------- Layer 2: solver output ----------

/**
 * ENUMERATION RULE — amended 22:40 after measuring against the built network.
 *
 * Only the SHORTEST signed route between target and diseaseGene is
 * enumerated, and only over edges clearing MIN_EDGE_REFS.
 *
 * Measured on all four demo pairs, the original rule (all routes to depth 4)
 * hit the 200-path cap on every single pair, which made consistencyFraction
 * a function of BFS visit order rather than biology, and returned CONTESTED
 * at 49-74% for 37 out of 37 cases. A network with 61k signed edges contains
 * a route supporting almost any sign; "some route exists" is not a claim.
 *
 * Shortest-route enumeration yields 1 to 11 paths per claim, nothing
 * truncates, and the chain becomes small enough to render and audit.
 */
export const MAX_PATH_DEPTH = 3;

/** Evidence floor. Edges below this are excluded from traversal entirely. */
export const MIN_EDGE_REFS = 3;

/** Safety valve only. Shortest-route enumeration does not approach this. */
export const MAX_PATHS_ENUMERATED = 200;

export const MAX_PATHS_RETAINED = 20;
export const MAX_EXPLANATION_CHARS = 90;

export interface PathStep {
  from: string;
  to: string;
  sign: Sign;
  nRefs: number;
  pmids: string[];
}

export interface SignedPath {
  steps: PathStep[];
  /** drugEffectOnTarget × product of step signs. */
  netSign: Sign;
  /** Three-way on purpose: a boolean would merge REFUTED with UNDETERMINED. */
  status: PathStatus;
  /** Weakest link, for ranking. */
  minRefs: number;
}

export interface Tier1Result {
  verdict: Verdict;
  requiredSign: Sign;
  /** Length of the shortest signed route, in hops. Null when no route exists. */
  hops: number | null;
  consistencyFraction: number | null;
  consistentCount: number;
  refutedCount: number;
  undeterminedCount: number;
  /** Counts above are over all paths found; `paths` holds only the retained top slice. */
  totalPathsFound: number;
  /** True when enumeration hit MAX_PATHS_ENUMERATED. */
  truncated: boolean;
  /** Top MAX_PATHS_RETAINED by minRefs, descending. */
  paths: SignedPath[];
  /** Template-generated, never LLM-written. Max MAX_EXPLANATION_CHARS. */
  explanation: string;
}

// ---------- Tiers 2 to 4: annotations, not verdicts ----------

export interface Tier2Result {
  status: 'SUPPORTED' | 'WEAK' | 'NO_EVIDENCE' | 'UNAVAILABLE';
  associationScore: number | null;
  geneticEvidenceCount: number | null;
  targetId?: string; // Ensembl
  diseaseId?: string; // EFO
}

export interface Tier3Result {
  status: 'CLEAR' | 'PRIOR_FAILURE' | 'PRIOR_ART' | 'UNAVAILABLE';
  trials: Array<{
    nctId: string;
    title: string;
    overallStatus: string;
    /** The sponsor's own words. Surface verbatim, never paraphrased. */
    whyStopped?: string;
  }>;
}

export interface Tier4Estimate {
  assayName: string;
  estimatedCostUSD: number;
  estimatedWeeks: number;
  /** Literal true so the UI can never present this as a real quote. */
  isMock: true;
}

// ---------- Top level ----------

export interface Hypothesis {
  id: string;
  /** Joins this hypothesis to its edge in the merged graph. */
  linkId: LinkId;
  claim: CompiledClaim;
  /**
   * 1-10. The OLD signal, kept only for contrast on stage.
   * Null when scoring failed — never defaulted, because a fake mid-range
   * score would contaminate the benchmark means.
   */
  llmConfidence: number | null;
  tier1: Tier1Result;
  tier2?: Tier2Result;
  tier3?: Tier3Result;
  tier4: Tier4Estimate;
  /** Always equals tier1.verdict. Tiers 2 through 4 never modify it. */
  finalVerdict: Verdict;
}

// ---------- Selection ----------
// 6-10 nodes per side means up to 100 cross edges. Compilability is the
// selection rule: an edge the system cannot ground is not a hypothesis.
// Uncompiled edges stay on screen in slate, never hidden.

export const MAX_COMPILED_HYPOTHESES = 12;

export interface CandidatePair {
  linkId: LinkId;
  targetSymbol: string;
  diseaseGeneSymbol: string;
  targetDegree: number;
  diseaseGeneDegree: number;
  /** targetDegree × diseaseGeneDegree. Denser neighbourhoods first. */
  rankScore: number;
}

export function outDegree(net: SignedNetwork, symbol: string): number {
  return net[symbol]?.length ?? 0;
}

// ---------- Benchmark ----------

export interface BenchmarkPair {
  id: string;
  drug: string;
  disease: string;
  /** One line on the documented mechanism, for the results table. */
  mechanismNote: string;
  /** PMID or DOI backing the mechanism. */
  sourceRef?: string;
  correct: CompiledClaim;
  /** Exactly one sign inverted. Prose reads identically fluent. */
  corrupted: CompiledClaim;
  invertedField: 'drugEffectOnTarget' | 'diseaseDirection';
}

export type BenchmarkArm = 'correct' | 'corrupted';

export interface BenchmarkRow {
  pairId: string;
  /** Null means no score obtained. Excluded from means, counted separately. */
  llmScoreCorrect: number | null;
  llmScoreCorrupted: number | null;
  verifierCorrect: Verdict;
  verifierCorrupted: Verdict;
}

export type VerdictDistribution = Record<Verdict, number>;

export function emptyVerdictDistribution(): VerdictDistribution {
  return { REFUTED: 0, CONTESTED: 0, CONSISTENT: 0, UNDETERMINED: 0 };
}

export interface DeterminismTrial {
  pairId: string;
  arm: BenchmarkArm;
  /** Must match the temperature the product uses, or the comparison is rigged. */
  temperature: number;
  llmScores: Array<number | null>;
  verifierVerdicts: Verdict[];
}

export interface BenchmarkSummary {
  n: number;
  /** Scoring calls that returned no usable number. Reported, never absorbed. */
  nLlmScoreFailures: number;
  llmTemperature: number;
  llmMeanCorrect: number;
  llmMeanCorrupted: number;
  /** |correct - corrupted| */
  llmSeparation: number;
  llmScoreStdDev: number;
  /** Fraction of correct twins marked CONSISTENT. */
  verifierAccuracyCorrect: number;
  /** Fraction of corrupted twins marked REFUTED. */
  verifierAccuracyCorrupted: number;
  /**
   * Full distribution for both arms. A single accuracy scalar hides the
   * UNDETERMINED tail that sparse network coverage produces, and that
   * tail has to be explainable on stage.
   */
  verdictDistributionCorrect: VerdictDistribution;
  verdictDistributionCorrupted: VerdictDistribution;
  determinismTrials: number;
  /** Expected: 0. */
  verifierStdDev: number;
}
