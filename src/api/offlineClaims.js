// Hand-verified drug-to-target signs, used when the model cannot be reached.
//
// The compiler asks a language model for exactly one fact that is not already in
// OmniPath: does this drug activate or inhibit its target. That fact is textbook
// pharmacology for well-known drugs, so when the API is unavailable — no key, no
// quota, no wifi — the pass can still run from a table a human checked.
//
// This is a fallback, not a cache of model output. Nothing here was generated;
// each line is the drug's established primary action. A claim compiled this way
// says so in extractionNotes, and the receipt's Audit section shows that text, so
// an offline compile is never presented as an extraction that happened.
//
// The verdict itself is unaffected either way: it comes from arithmetic over
// OmniPath, and this table only supplies the first factor in the product.

/** −1 inhibits, blocks, antagonises or degrades. +1 activates or agonises. */
const DRUG_TARGET_SIGNS = {
  // JAK inhibitors
  tofacitinib: { JAK1: -1, JAK2: -1, JAK3: -1, STAT3: -1 },
  baricitinib: { JAK1: -1, JAK2: -1 },
  ruxolitinib: { JAK1: -1, JAK2: -1 },
  upadacitinib: { JAK1: -1 },

  // Glucocorticoid receptor agonists
  dexamethasone: { NR3C1: 1 },
  prednisone: { NR3C1: 1 },
  prednisolone: { NR3C1: 1 },
  hydrocortisone: { NR3C1: 1 },
  budesonide: { NR3C1: 1 },

  // Kinase inhibitors
  imatinib: { ABL1: -1, KIT: -1, PDGFRA: -1, PDGFRB: -1 },
  dasatinib: { ABL1: -1, SRC: -1, KIT: -1 },
  nilotinib: { ABL1: -1 },
  gefitinib: { EGFR: -1 },
  erlotinib: { EGFR: -1 },
  osimertinib: { EGFR: -1 },
  vemurafenib: { BRAF: -1 },
  trametinib: { MAP2K1: -1, MAP2K2: -1 },
  palbociclib: { CDK4: -1, CDK6: -1 },
  sunitinib: { KIT: -1, PDGFRB: -1, FLT3: -1 },
  sorafenib: { BRAF: -1, PDGFRB: -1 },

  // mTOR
  sirolimus: { MTOR: -1 },
  rapamycin: { MTOR: -1 },
  everolimus: { MTOR: -1 },
  temsirolimus: { MTOR: -1 },

  // AMPK activation. Present for completeness, though AMPK reaches OmniPath
  // only as a complex, so these rarely resolve.
  metformin: { PRKAA1: 1, PRKAA2: 1 },

  // Cytokine and receptor blockade
  infliximab: { TNF: -1 },
  adalimumab: { TNF: -1 },
  etanercept: { TNF: -1 },
  golimumab: { TNF: -1 },
  tocilizumab: { IL6R: -1 },
  anakinra: { IL1R1: -1 },
  ustekinumab: { IL12B: -1, IL23A: -1 },
  secukinumab: { IL17A: -1 },
  rituximab: { MS4A1: -1 },
  trastuzumab: { ERBB2: -1 },
  bevacizumab: { VEGFA: -1 },

  // Cyclooxygenase
  celecoxib: { PTGS2: -1 },
  aspirin: { PTGS1: -1, PTGS2: -1 },
  ibuprofen: { PTGS1: -1, PTGS2: -1 },
  naproxen: { PTGS1: -1, PTGS2: -1 },
  indomethacin: { PTGS1: -1, PTGS2: -1 },

  // Statins
  atorvastatin: { HMGCR: -1 },
  simvastatin: { HMGCR: -1 },
  rosuvastatin: { HMGCR: -1 },
  pravastatin: { HMGCR: -1 },

  // Cardiovascular
  losartan: { AGTR1: -1 },
  valsartan: { AGTR1: -1 },
  propranolol: { ADRB1: -1, ADRB2: -1 },
  metoprolol: { ADRB1: -1 },
  carvedilol: { ADRB1: -1, ADRB2: -1 },
  verapamil: { CACNA1C: -1 },
  amlodipine: { CACNA1C: -1 },
  warfarin: { VKORC1: -1 },
  clopidogrel: { P2RY12: -1 },

  // Assorted well-characterised actions
  methotrexate: { DHFR: -1 },
  allopurinol: { XDH: -1 },
  sildenafil: { PDE5A: -1 },
  fluoxetine: { SLC6A4: -1 },
  sertraline: { SLC6A4: -1 },
  montelukast: { CYSLTR1: -1 },
  bortezomib: { PSMB5: -1 },
  colchicine: { TUBB: -1 },
  hydroxychloroquine: { TLR7: -1, TLR9: -1 },
  salbutamol: { ADRB2: 1 },
  albuterol: { ADRB2: 1 },
  thalidomide: { CRBN: 1 },
  lenalidomide: { CRBN: 1 },
}

export const OFFLINE_NOTE =
  'Offline compile: drug-target sign from a hand-verified table because the model was unreachable.'

/**
 * The established sign for this drug on this target, or null if not tabulated.
 *
 * Returns null rather than a guess. An untabulated drug should fail to compile
 * and be counted as untested, not be assigned a sign nobody checked.
 */
export function offlineDrugEffect(drug, target) {
  if (typeof drug !== 'string' || typeof target !== 'string') return null
  const entry = DRUG_TARGET_SIGNS[drug.trim().toLowerCase()]
  if (entry == null) return null
  return entry[target.toUpperCase()] ?? null
}
