/**
 * Curated demo pairs for the landing page.
 *
 * Each loads a precompiled fixture from public/demo/ so the pass skips both
 * PubChem round-trips and LLM decomposition. The compile step still runs live:
 * that is the point of the demo.
 */

/** @typedef {{ id: string, drug: string, disease: string, label: string, hint: string }} DemoPair */

/** @type {DemoPair[]} */
export const DEMO_PAIRS = [
  {
    id: 'tofacitinib-ra',
    drug: 'tofacitinib',
    disease: 'rheumatoid arthritis',
    label: 'Tofacitinib · rheumatoid arthritis',
    hint: 'Mixed verdicts — high model confidence, contested paths',
  },
  {
    id: 'imatinib-cml',
    drug: 'imatinib',
    disease: 'chronic myeloid leukemia',
    label: 'Imatinib · chronic myeloid leukemia',
    hint: 'BCR-ABL inhibitor with dense signed routes',
  },
  {
    id: 'rosiglitazone-t2d',
    drug: 'rosiglitazone',
    disease: 'type 2 diabetes',
    label: 'Rosiglitazone · type 2 diabetes',
    hint: 'Mechanisms the network refutes',
  },
  {
    id: 'dexamethasone-ra',
    drug: 'dexamethasone',
    disease: 'rheumatoid arthritis',
    label: 'Dexamethasone · rheumatoid arthritis',
    hint: 'Agonist logic — refuted at a direct hop',
  },
]

/** @param {string} id */
export function demoFixtureUrl(id) {
  return `/demo/${id}.json`
}
