/**
 * Reality-labelled pairs: drugs that were approved for an indication, and
 * drugs that went into humans for an indication and did not work.
 *
 * The sign-flip set answers "can each system catch an inverted mechanism." It
 * cannot answer "does each system pick better experiments," because its wrong
 * answers were manufactured. This set exists to test the second question with
 * labels nobody in this repository chose.
 *
 * LABEL SOURCE. Labels come from documented regulatory outcomes and published
 * phase 2/3 results, not from ClinicalTrials.gov status. That field is a poor
 * proxy for efficacy: most terminations are administrative, and the large
 * efficacy failures usually run to completion and report a negative result, so
 * they are never marked terminated at all. Trial identifiers below are pointers
 * for a reader to check, not the basis of the label.
 *
 * DESIGN. Most entries are drug-matched: the same drug, the same target, one
 * indication where it is approved and one where it failed. Approved mechanisms
 * are far better studied than abandoned ones, so an unmatched comparison would
 * mostly measure how much literature exists rather than whether the mechanism
 * is coherent. Holding the drug fixed holds that confound fixed too.
 */

/**
 * @typedef {object} OutcomePair
 * @property {string} id
 * @property {string} drug
 * @property {string} disease
 * @property {string} target
 * @property {1|-1} drugEffectOnTarget
 * @property {string} diseaseGene
 * @property {'UP'|'DOWN'} diseaseDirection
 * @property {'APPROVED'|'FAILED'} outcome     what happened in humans
 * @property {string} outcomeNote
 * @property {string} [matchedWith]            id of the same drug's other indication
 * @property {string} [trialRef]
 */

/** @type {OutcomePair[]} */
export const OUTCOME_PAIRS = [
  // ---- TNF blockade: works in some inflammatory disease, not others ----
  {
    id: 'o01', drug: 'etanercept', disease: 'plaque psoriasis',
    target: 'TNF', drugEffectOnTarget: -1, diseaseGene: 'TNFRSF1A', diseaseDirection: 'UP',
    outcome: 'APPROVED', matchedWith: 'o02',
    outcomeNote: 'Approved for plaque psoriasis in 2004.',
  },
  {
    id: 'o02', drug: 'etanercept', disease: 'crohn disease',
    target: 'TNF', drugEffectOnTarget: -1, diseaseGene: 'TNFRSF1A', diseaseDirection: 'UP',
    outcome: 'FAILED', matchedWith: 'o01',
    outcomeNote: 'No better than placebo in active Crohn disease despite the same target as infliximab.',
  },
  {
    id: 'o03', drug: 'infliximab', disease: 'crohn disease',
    target: 'TNF', drugEffectOnTarget: -1, diseaseGene: 'TNFRSF1A', diseaseDirection: 'UP',
    outcome: 'APPROVED', matchedWith: 'o04',
    outcomeNote: 'Approved for Crohn disease in 1998.',
  },
  {
    id: 'o04', drug: 'infliximab', disease: 'chronic heart failure',
    target: 'TNF', drugEffectOnTarget: -1, diseaseGene: 'TNFRSF1A', diseaseDirection: 'UP',
    outcome: 'FAILED', matchedWith: 'o03',
    outcomeNote: 'ATTACH: no benefit and higher rates of death and hospitalisation at the higher dose.',
  },

  // ---- IL-17 blockade: works in psoriasis, actively harmful in Crohn ----
  {
    id: 'o05', drug: 'secukinumab', disease: 'plaque psoriasis',
    target: 'IL17A', drugEffectOnTarget: -1, diseaseGene: 'IL17RA', diseaseDirection: 'UP',
    outcome: 'APPROVED', matchedWith: 'o06',
    outcomeNote: 'Approved for plaque psoriasis in 2015.',
  },
  {
    id: 'o06', drug: 'secukinumab', disease: 'crohn disease',
    target: 'IL17A', drugEffectOnTarget: -1, diseaseGene: 'IL17RA', diseaseDirection: 'UP',
    outcome: 'FAILED', matchedWith: 'o05',
    outcomeNote: 'Trial stopped early: worse outcomes on drug than on placebo.',
  },

  // ---- VEGF blockade ----
  {
    id: 'o07', drug: 'bevacizumab', disease: 'colorectal cancer',
    target: 'VEGFA', drugEffectOnTarget: -1, diseaseGene: 'KDR', diseaseDirection: 'UP',
    outcome: 'APPROVED', matchedWith: 'o08',
    outcomeNote: 'Approved for metastatic colorectal cancer in 2004.',
  },
  {
    id: 'o08', drug: 'bevacizumab', disease: 'glioblastoma',
    target: 'VEGFA', drugEffectOnTarget: -1, diseaseGene: 'KDR', diseaseDirection: 'UP',
    outcome: 'FAILED', matchedWith: 'o07',
    outcomeNote: 'AVAglio and RTOG-0825: progression-free gain, no overall survival benefit.',
  },

  // ---- HER2: the drug is right, the patient selection was not ----
  {
    id: 'o09', drug: 'trastuzumab', disease: 'HER2-positive breast cancer',
    target: 'ERBB2', drugEffectOnTarget: -1, diseaseGene: 'AKT1', diseaseDirection: 'UP',
    outcome: 'APPROVED', matchedWith: 'o10',
    outcomeNote: 'Approved for HER2-amplified breast cancer in 1998.',
  },
  {
    id: 'o10', drug: 'trastuzumab', disease: 'HER2-negative breast cancer',
    target: 'ERBB2', drugEffectOnTarget: -1, diseaseGene: 'AKT1', diseaseDirection: 'UP',
    outcome: 'FAILED', matchedWith: 'o09',
    outcomeNote: 'NSABP B-47: no benefit in tumours without HER2 amplification.',
  },

  // ---- EGFR: same drug, selected versus unselected patients ----
  {
    id: 'o11', drug: 'gefitinib', disease: 'EGFR-mutant non-small cell lung cancer',
    target: 'EGFR', drugEffectOnTarget: -1, diseaseGene: 'MAPK1', diseaseDirection: 'UP',
    outcome: 'APPROVED', matchedWith: 'o12',
    outcomeNote: 'Approved for EGFR exon 19/21 mutant NSCLC.',
  },
  {
    id: 'o12', drug: 'gefitinib', disease: 'unselected non-small cell lung cancer',
    target: 'EGFR', drugEffectOnTarget: -1, diseaseGene: 'MAPK1', diseaseDirection: 'UP',
    outcome: 'FAILED', matchedWith: 'o11',
    outcomeNote: 'ISEL: no significant survival benefit in an unselected population.',
  },
  {
    id: 'o13', drug: 'cetuximab', disease: 'KRAS wild-type colorectal cancer',
    target: 'EGFR', drugEffectOnTarget: -1, diseaseGene: 'MAPK1', diseaseDirection: 'UP',
    outcome: 'APPROVED', matchedWith: 'o14',
    outcomeNote: 'Approved, with the label restricted to KRAS wild-type tumours.',
  },
  {
    id: 'o14', drug: 'cetuximab', disease: 'KRAS-mutant colorectal cancer',
    target: 'EGFR', drugEffectOnTarget: -1, diseaseGene: 'MAPK1', diseaseDirection: 'UP',
    outcome: 'FAILED', matchedWith: 'o13',
    outcomeNote: 'No benefit when KRAS downstream of EGFR is constitutively active.',
  },

  // ---- MEK inhibition ----
  {
    id: 'o15', drug: 'trametinib', disease: 'BRAF-mutant melanoma',
    target: 'MAP2K1', drugEffectOnTarget: -1, diseaseGene: 'MAPK1', diseaseDirection: 'UP',
    outcome: 'APPROVED', matchedWith: 'o16',
    outcomeNote: 'Approved for BRAF V600 melanoma in 2013.',
  },
  {
    id: 'o16', drug: 'selumetinib', disease: 'KRAS-mutant non-small cell lung cancer',
    target: 'MAP2K1', drugEffectOnTarget: -1, diseaseGene: 'MAPK1', diseaseDirection: 'UP',
    outcome: 'FAILED', matchedWith: 'o15',
    outcomeNote: 'SELECT-1: no progression-free or overall survival benefit.',
  },

  // ---- IL-6 blockade ----
  {
    id: 'o17', drug: 'tocilizumab', disease: 'rheumatoid arthritis',
    target: 'IL6R', drugEffectOnTarget: -1, diseaseGene: 'STAT3', diseaseDirection: 'UP',
    outcome: 'APPROVED', matchedWith: 'o18',
    outcomeNote: 'Approved for rheumatoid arthritis in 2010.',
  },
  {
    id: 'o18', drug: 'tocilizumab', disease: 'ankylosing spondylitis',
    target: 'IL6R', drugEffectOnTarget: -1, diseaseGene: 'STAT3', diseaseDirection: 'UP',
    outcome: 'FAILED', matchedWith: 'o17',
    outcomeNote: 'BUILDER: no efficacy despite clear IL-6 elevation in the disease.',
  },

  // ---- B-cell depletion ----
  {
    id: 'o19', drug: 'rituximab', disease: 'rheumatoid arthritis',
    target: 'MS4A1', drugEffectOnTarget: -1, diseaseGene: 'CD19', diseaseDirection: 'UP',
    outcome: 'APPROVED', matchedWith: 'o20',
    outcomeNote: 'Approved for rheumatoid arthritis in 2006.',
  },
  {
    id: 'o20', drug: 'rituximab', disease: 'systemic lupus erythematosus',
    target: 'MS4A1', drugEffectOnTarget: -1, diseaseGene: 'CD19', diseaseDirection: 'UP',
    outcome: 'FAILED', matchedWith: 'o19',
    outcomeNote: 'EXPLORER and LUNAR both missed their primary endpoints.',
  },

  // ---- Unmatched, well-known efficacy failures ----
  {
    id: 'o21', drug: 'figitumumab', disease: 'non-small cell lung cancer',
    target: 'IGF1R', drugEffectOnTarget: -1, diseaseGene: 'AKT1', diseaseDirection: 'UP',
    outcome: 'FAILED',
    outcomeNote: 'Phase 3 stopped early for futility and excess serious adverse events.',
  },
  {
    id: 'o22', drug: 'semagacestat', disease: 'alzheimer disease',
    target: 'PSEN1', drugEffectOnTarget: -1, diseaseGene: 'APP', diseaseDirection: 'UP',
    outcome: 'FAILED',
    outcomeNote: 'Gamma-secretase inhibition worsened cognition relative to placebo.',
  },
  {
    id: 'o23', drug: 'verubecestat', disease: 'alzheimer disease',
    target: 'BACE1', drugEffectOnTarget: -1, diseaseGene: 'APP', diseaseDirection: 'UP',
    outcome: 'FAILED',
    outcomeNote: 'EPOCH and APECS stopped for futility despite target engagement.',
  },
  {
    id: 'o24', drug: 'torcetrapib', disease: 'coronary artery disease',
    target: 'CETP', drugEffectOnTarget: -1, diseaseGene: 'APOA1', diseaseDirection: 'DOWN',
    outcome: 'FAILED',
    outcomeNote: 'ILLUMINATE: raised HDL as designed and increased mortality.',
  },
  {
    id: 'o25', drug: 'losmapimod', disease: 'chronic obstructive pulmonary disease',
    target: 'MAPK14', drugEffectOnTarget: -1, diseaseGene: 'IL6', diseaseDirection: 'UP',
    outcome: 'FAILED',
    outcomeNote: 'p38 inhibition reduced inflammatory markers without clinical benefit.',
  },

  // ---- Unmatched approvals, for balance ----
  {
    id: 'o26', drug: 'imatinib', disease: 'chronic myeloid leukemia',
    target: 'ABL1', drugEffectOnTarget: -1, diseaseGene: 'CRKL', diseaseDirection: 'UP',
    outcome: 'APPROVED',
    outcomeNote: 'Approved in 2001; the canonical targeted-therapy success.',
  },
  {
    id: 'o27', drug: 'tofacitinib', disease: 'rheumatoid arthritis',
    target: 'JAK2', drugEffectOnTarget: -1, diseaseGene: 'STAT3', diseaseDirection: 'UP',
    outcome: 'APPROVED',
    outcomeNote: 'Approved for rheumatoid arthritis in 2012.',
  },
  {
    id: 'o28', drug: 'palbociclib', disease: 'HR-positive breast cancer',
    target: 'CDK4', drugEffectOnTarget: -1, diseaseGene: 'RB1', diseaseDirection: 'DOWN',
    outcome: 'APPROVED',
    outcomeNote: 'Approved in 2015 for hormone-receptor-positive advanced breast cancer.',
  },
  {
    id: 'o29', drug: 'venetoclax', disease: 'chronic lymphocytic leukemia',
    target: 'BCL2', drugEffectOnTarget: -1, diseaseGene: 'CASP3', diseaseDirection: 'DOWN',
    outcome: 'APPROVED',
    outcomeNote: 'Approved in 2016 for chronic lymphocytic leukemia.',
  },
  {
    id: 'o30', drug: 'enzalutamide', disease: 'prostate cancer',
    target: 'AR', drugEffectOnTarget: -1, diseaseGene: 'TMPRSS2', diseaseDirection: 'UP',
    outcome: 'APPROVED',
    outcomeNote: 'Approved in 2012 for metastatic castration-resistant prostate cancer.',
  },
]

/** @returns {import('../src/types.ts').CompiledClaim} */
export function toClaim(pair) {
  return {
    drug: pair.drug,
    disease: pair.disease,
    target: pair.target,
    drugEffectOnTarget: pair.drugEffectOnTarget,
    diseaseGene: pair.diseaseGene,
    diseaseDirection: pair.diseaseDirection,
  }
}
