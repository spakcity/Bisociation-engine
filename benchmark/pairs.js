/**
 * Fifty drug-disease pairs with documented mechanisms.
 *
 * Each is the `correct` arm of a BenchmarkPair; benchmark/corrupt.js derives
 * the twin. Selection favours kinases, transcription factors, and nuclear
 * receptors, which are dense in OmniPath. Transporters, metabolic enzymes, and
 * ion channels are sparse and were avoided — as was anything routing through
 * AMPK, which OmniPath models only as a complex.
 *
 * `mechanismNote` is author-supplied prose for the results table. It is NOT
 * evidence and is never cited as such: the cited part of this benchmark is the
 * PMIDs on each network edge, which come from OmniPath's curators.
 */

/**
 * @typedef {object} Pair
 * @property {string} id
 * @property {string} drug
 * @property {string} disease
 * @property {string} target            gene the drug acts on
 * @property {1|-1} drugEffectOnTarget
 * @property {string} diseaseGene
 * @property {'UP'|'DOWN'} diseaseDirection
 * @property {string} mechanismNote
 */

/** @type {Pair[]} */
export const PAIRS = [
  // ---- BCR-ABL and the tyrosine kinase inhibitors ----
  {
    id: 'p01', drug: 'imatinib', disease: 'chronic myeloid leukemia',
    target: 'ABL1', drugEffectOnTarget: -1, diseaseGene: 'CRKL', diseaseDirection: 'UP',
    mechanismNote: 'Occupies the ABL1 ATP pocket; CRKL phosphorylation is the standard pharmacodynamic readout.',
  },
  {
    id: 'p02', drug: 'dasatinib', disease: 'chronic myeloid leukemia',
    target: 'ABL1', drugEffectOnTarget: -1, diseaseGene: 'STAT5A', diseaseDirection: 'UP',
    mechanismNote: 'Dual ABL1/SRC inhibitor; BCR-ABL1 drives constitutive STAT5A activation.',
  },
  {
    id: 'p03', drug: 'nilotinib', disease: 'chronic myeloid leukemia',
    target: 'ABL1', drugEffectOnTarget: -1, diseaseGene: 'CRKL', diseaseDirection: 'UP',
    mechanismNote: 'Higher-affinity ABL1 inhibitor designed around imatinib resistance mutations.',
  },
  {
    id: 'p04', drug: 'bosutinib', disease: 'chronic myeloid leukemia',
    target: 'ABL1', drugEffectOnTarget: -1, diseaseGene: 'STAT5A', diseaseDirection: 'UP',
    mechanismNote: 'ABL1/SRC inhibitor used after intolerance to earlier-line agents.',
  },

  // ---- JAK/STAT ----
  {
    id: 'p05', drug: 'tofacitinib', disease: 'rheumatoid arthritis',
    target: 'JAK2', drugEffectOnTarget: -1, diseaseGene: 'STAT3', diseaseDirection: 'UP',
    mechanismNote: 'Pan-JAK inhibitor; synovial STAT3 activation is a hallmark of the inflamed joint.',
  },
  {
    id: 'p06', drug: 'ruxolitinib', disease: 'myelofibrosis',
    target: 'JAK2', drugEffectOnTarget: -1, diseaseGene: 'STAT3', diseaseDirection: 'UP',
    mechanismNote: 'JAK1/2 inhibitor; JAK2 V617F drives ligand-independent STAT signalling.',
  },
  {
    id: 'p07', drug: 'fedratinib', disease: 'myelofibrosis',
    target: 'JAK2', drugEffectOnTarget: -1, diseaseGene: 'STAT5A', diseaseDirection: 'UP',
    mechanismNote: 'JAK2-selective inhibitor; STAT5A is the principal effector of JAK2 V617F.',
  },
  {
    id: 'p08', drug: 'baricitinib', disease: 'rheumatoid arthritis',
    target: 'JAK1', drugEffectOnTarget: -1, diseaseGene: 'STAT1', diseaseDirection: 'UP',
    mechanismNote: 'JAK1/2 inhibitor; interferon-driven STAT1 signatures are elevated in RA synovium.',
  },
  {
    id: 'p09', drug: 'upadacitinib', disease: 'rheumatoid arthritis',
    target: 'JAK1', drugEffectOnTarget: -1, diseaseGene: 'STAT3', diseaseDirection: 'UP',
    mechanismNote: 'JAK1-selective inhibitor; blocks IL-6 family signalling into STAT3.',
  },
  {
    id: 'p10', drug: 'tocilizumab', disease: 'rheumatoid arthritis',
    target: 'IL6R', drugEffectOnTarget: -1, diseaseGene: 'STAT3', diseaseDirection: 'UP',
    mechanismNote: 'Blocks the IL-6 receptor upstream of gp130 and STAT3.',
  },

  // ---- EGFR / ERBB ----
  {
    id: 'p11', drug: 'gefitinib', disease: 'non-small cell lung cancer',
    target: 'EGFR', drugEffectOnTarget: -1, diseaseGene: 'MAPK1', diseaseDirection: 'UP',
    mechanismNote: 'Reversible EGFR inhibitor; activating EGFR mutations drive ERK signalling.',
  },
  {
    id: 'p12', drug: 'erlotinib', disease: 'non-small cell lung cancer',
    target: 'EGFR', drugEffectOnTarget: -1, diseaseGene: 'MAPK3', diseaseDirection: 'UP',
    mechanismNote: 'Reversible EGFR inhibitor active in exon 19 deletion and L858R disease.',
  },
  {
    id: 'p13', drug: 'osimertinib', disease: 'non-small cell lung cancer',
    target: 'EGFR', drugEffectOnTarget: -1, diseaseGene: 'AKT1', diseaseDirection: 'UP',
    mechanismNote: 'Covalent third-generation EGFR inhibitor covering the T790M resistance mutation.',
  },
  {
    id: 'p14', drug: 'cetuximab', disease: 'colorectal cancer',
    target: 'EGFR', drugEffectOnTarget: -1, diseaseGene: 'MAPK1', diseaseDirection: 'UP',
    mechanismNote: 'Monoclonal antibody blocking ligand binding to the EGFR ectodomain.',
  },
  {
    id: 'p15', drug: 'lapatinib', disease: 'breast cancer',
    target: 'ERBB2', drugEffectOnTarget: -1, diseaseGene: 'MAPK1', diseaseDirection: 'UP',
    mechanismNote: 'Dual EGFR/ERBB2 kinase inhibitor for HER2-amplified disease.',
  },
  {
    id: 'p16', drug: 'trastuzumab', disease: 'breast cancer',
    target: 'ERBB2', drugEffectOnTarget: -1, diseaseGene: 'AKT1', diseaseDirection: 'UP',
    mechanismNote: 'Antibody against the HER2 ectodomain; reduces PI3K/AKT output.',
  },

  // ---- RAF / MEK / ERK ----
  {
    id: 'p17', drug: 'vemurafenib', disease: 'melanoma',
    target: 'BRAF', drugEffectOnTarget: -1, diseaseGene: 'MAP2K1', diseaseDirection: 'UP',
    mechanismNote: 'Selective inhibitor of BRAF V600E, which phosphorylates MEK1 constitutively.',
  },
  {
    id: 'p18', drug: 'dabrafenib', disease: 'melanoma',
    target: 'BRAF', drugEffectOnTarget: -1, diseaseGene: 'MAPK1', diseaseDirection: 'UP',
    mechanismNote: 'BRAF V600E inhibitor; ERK reactivation is the dominant resistance route.',
  },
  {
    id: 'p19', drug: 'trametinib', disease: 'melanoma',
    target: 'MAP2K1', drugEffectOnTarget: -1, diseaseGene: 'MAPK1', diseaseDirection: 'UP',
    mechanismNote: 'Allosteric MEK1/2 inhibitor, given with a BRAF inhibitor to delay resistance.',
  },
  {
    id: 'p20', drug: 'sorafenib', disease: 'hepatocellular carcinoma',
    target: 'RAF1', drugEffectOnTarget: -1, diseaseGene: 'MAPK1', diseaseDirection: 'UP',
    mechanismNote: 'Multikinase inhibitor with RAF1 and VEGFR activity.',
  },

  // ---- PI3K / AKT / MTOR ----
  {
    id: 'p21', drug: 'sirolimus', disease: 'lymphangioleiomyomatosis',
    target: 'MTOR', drugEffectOnTarget: -1, diseaseGene: 'RPS6KB1', diseaseDirection: 'UP',
    mechanismNote: 'mTORC1 inhibition via FKBP12; S6K1 phosphorylation is the canonical readout.',
  },
  {
    id: 'p22', drug: 'everolimus', disease: 'renal cell carcinoma',
    target: 'MTOR', drugEffectOnTarget: -1, diseaseGene: 'EIF4EBP1', diseaseDirection: 'DOWN',
    mechanismNote: 'mTORC1 phosphorylation inactivates the translational repressor 4E-BP1; a rapalog restores it.',
  },
  {
    id: 'p23', drug: 'alpelisib', disease: 'breast cancer',
    target: 'PIK3CA', drugEffectOnTarget: -1, diseaseGene: 'RPS6KB1', diseaseDirection: 'UP',
    mechanismNote: 'PI3K-alpha inhibitor for PIK3CA-mutant disease, upstream of S6 kinase.',
  },
  {
    id: 'p24', drug: 'ibrutinib', disease: 'chronic lymphocytic leukemia',
    target: 'BTK', drugEffectOnTarget: -1, diseaseGene: 'PLCG2', diseaseDirection: 'UP',
    mechanismNote: 'Covalent BTK inhibitor; BTK phosphorylates PLCG2 in B-cell receptor signalling.',
  },

  // ---- TNF and interleukin blockade ----
  {
    id: 'p25', drug: 'infliximab', disease: 'crohn disease',
    target: 'TNF', drugEffectOnTarget: -1, diseaseGene: 'TNFRSF1A', diseaseDirection: 'UP',
    mechanismNote: 'Neutralises soluble and membrane TNF, the activating ligand for TNFR1.',
  },
  {
    id: 'p26', drug: 'adalimumab', disease: 'rheumatoid arthritis',
    target: 'TNF', drugEffectOnTarget: -1, diseaseGene: 'TNFRSF1B', diseaseDirection: 'UP',
    mechanismNote: 'Fully human anti-TNF antibody; TNFR2 signalling is elevated in synovium.',
  },
  {
    id: 'p27', drug: 'etanercept', disease: 'psoriasis',
    target: 'TNF', drugEffectOnTarget: -1, diseaseGene: 'TNFRSF1A', diseaseDirection: 'UP',
    mechanismNote: 'Soluble TNFR2-Fc decoy receptor sequestering TNF before it reaches TNFR1.',
  },
  {
    id: 'p28', drug: 'anakinra', disease: 'rheumatoid arthritis',
    target: 'IL1R1', drugEffectOnTarget: -1, diseaseGene: 'NFKB1', diseaseDirection: 'UP',
    mechanismNote: 'Recombinant IL-1 receptor antagonist blocking MyD88-dependent signalling.',
  },
  {
    id: 'p29', drug: 'secukinumab', disease: 'psoriasis',
    target: 'IL17A', drugEffectOnTarget: -1, diseaseGene: 'IL17RA', diseaseDirection: 'UP',
    mechanismNote: 'Anti-IL-17A antibody; IL-17A is the activating ligand for IL-17RA on keratinocytes.',
  },
  {
    id: 'p30', drug: 'ustekinumab', disease: 'psoriasis',
    target: 'IL12B', drugEffectOnTarget: -1, diseaseGene: 'STAT4', diseaseDirection: 'UP',
    mechanismNote: 'Targets the shared p40 subunit of IL-12 and IL-23, upstream of STAT4.',
  },

  // ---- Nuclear receptors ----
  {
    id: 'p31', drug: 'dexamethasone', disease: 'inflammation',
    target: 'NR3C1', drugEffectOnTarget: 1, diseaseGene: 'RELA', diseaseDirection: 'UP',
    mechanismNote: 'Glucocorticoid receptor agonist; ligand-bound NR3C1 transrepresses RELA.',
  },
  {
    id: 'p32', drug: 'prednisolone', disease: 'asthma',
    target: 'NR3C1', drugEffectOnTarget: 1, diseaseGene: 'NFKB1', diseaseDirection: 'UP',
    mechanismNote: 'Glucocorticoid agonist suppressing NF-kB-driven airway inflammation.',
  },
  {
    id: 'p33', drug: 'tamoxifen', disease: 'breast cancer',
    target: 'ESR1', drugEffectOnTarget: -1, diseaseGene: 'MYC', diseaseDirection: 'UP',
    mechanismNote: 'Selective estrogen receptor modulator; ESR1 transactivates MYC in breast epithelium.',
  },
  {
    id: 'p34', drug: 'fulvestrant', disease: 'breast cancer',
    target: 'ESR1', drugEffectOnTarget: -1, diseaseGene: 'CCND1', diseaseDirection: 'UP',
    mechanismNote: 'Selective estrogen receptor degrader; CCND1 is a direct ESR1 target gene.',
  },
  {
    id: 'p35', drug: 'bicalutamide', disease: 'prostate cancer',
    target: 'AR', drugEffectOnTarget: -1, diseaseGene: 'KLK3', diseaseDirection: 'UP',
    mechanismNote: 'Androgen receptor antagonist; KLK3 (PSA) is the canonical AR target gene.',
  },
  {
    id: 'p36', drug: 'enzalutamide', disease: 'prostate cancer',
    target: 'AR', drugEffectOnTarget: -1, diseaseGene: 'TMPRSS2', diseaseDirection: 'UP',
    mechanismNote: 'Second-generation AR antagonist; TMPRSS2 is androgen-responsive.',
  },
  {
    id: 'p37', drug: 'pioglitazone', disease: 'type 2 diabetes',
    target: 'PPARG', drugEffectOnTarget: 1, diseaseGene: 'NFKB1', diseaseDirection: 'UP',
    mechanismNote: 'PPAR-gamma agonist; ligand-bound PPARG antagonises NF-kB in adipose tissue.',
  },

  // ---- Cell cycle and apoptosis ----
  {
    id: 'p38', drug: 'palbociclib', disease: 'breast cancer',
    target: 'CDK4', drugEffectOnTarget: -1, diseaseGene: 'RB1', diseaseDirection: 'DOWN',
    mechanismNote: 'CDK4/6 inhibitor; CDK4 phosphorylation inactivates RB1 to release E2F.',
  },
  {
    id: 'p39', drug: 'abemaciclib', disease: 'breast cancer',
    target: 'CDK6', drugEffectOnTarget: -1, diseaseGene: 'RB1', diseaseDirection: 'DOWN',
    mechanismNote: 'CDK4/6 inhibitor restoring RB1-mediated G1 restriction.',
  },
  {
    id: 'p40', drug: 'venetoclax', disease: 'chronic lymphocytic leukemia',
    target: 'BCL2', drugEffectOnTarget: -1, diseaseGene: 'CASP3', diseaseDirection: 'DOWN',
    mechanismNote: 'BH3 mimetic displacing BIM from BCL2 to permit caspase activation.',
  },

  // ---- Chromatin and transcription ----
  {
    id: 'p41', drug: 'vorinostat', disease: 'cutaneous T-cell lymphoma',
    target: 'HDAC1', drugEffectOnTarget: -1, diseaseGene: 'CDKN1A', diseaseDirection: 'DOWN',
    mechanismNote: 'HDAC inhibitor; HDAC1 represses the CDKN1A promoter.',
  },
  {
    id: 'p42', drug: 'romidepsin', disease: 'cutaneous T-cell lymphoma',
    target: 'HDAC1', drugEffectOnTarget: -1, diseaseGene: 'CDKN1A', diseaseDirection: 'DOWN',
    mechanismNote: 'Cyclic peptide HDAC1/2 inhibitor derepressing p21.',
  },
  {
    id: 'p43', drug: 'azacitidine', disease: 'myelodysplastic syndrome',
    target: 'DNMT1', drugEffectOnTarget: -1, diseaseGene: 'CDKN2A', diseaseDirection: 'DOWN',
    mechanismNote: 'Hypomethylating agent; DNMT1 silences CDKN2A in MDS blasts.',
  },

  // ---- Immunosuppression ----
  {
    id: 'p44', drug: 'cyclosporine', disease: 'transplant rejection',
    target: 'PPP3CA', drugEffectOnTarget: -1, diseaseGene: 'NFATC1', diseaseDirection: 'UP',
    mechanismNote: 'Calcineurin inhibition blocks NFAT dephosphorylation and nuclear entry.',
  },
  {
    id: 'p45', drug: 'tacrolimus', disease: 'transplant rejection',
    target: 'PPP3CA', drugEffectOnTarget: -1, diseaseGene: 'NFATC1', diseaseDirection: 'UP',
    mechanismNote: 'FKBP12-tacrolimus complex inhibits calcineurin phosphatase activity.',
  },
  {
    id: 'p46', drug: 'hydroxychloroquine', disease: 'systemic lupus erythematosus',
    target: 'TLR9', drugEffectOnTarget: -1, diseaseGene: 'IRF7', diseaseDirection: 'UP',
    mechanismNote: 'Blocks endosomal acidification required for TLR9 sensing of self DNA.',
  },

  // ---- Angiogenesis and vascular ----
  {
    id: 'p47', drug: 'bevacizumab', disease: 'colorectal cancer',
    target: 'VEGFA', drugEffectOnTarget: -1, diseaseGene: 'KDR', diseaseDirection: 'UP',
    mechanismNote: 'Sequesters VEGF-A, the activating ligand for VEGFR2.',
  },
  {
    id: 'p48', drug: 'sunitinib', disease: 'renal cell carcinoma',
    target: 'KDR', drugEffectOnTarget: -1, diseaseGene: 'MAPK1', diseaseDirection: 'UP',
    mechanismNote: 'Multitargeted VEGFR/PDGFR inhibitor reducing tumour angiogenesis.',
  },
  {
    id: 'p49', drug: 'losartan', disease: 'hypertension',
    target: 'AGTR1', drugEffectOnTarget: -1, diseaseGene: 'GNAQ', diseaseDirection: 'UP',
    mechanismNote: 'Angiotensin II type 1 receptor blocker; AGTR1 is Gq-coupled in vascular smooth muscle.',
  },
  {
    id: 'p50', drug: 'crizotinib', disease: 'non-small cell lung cancer',
    target: 'ALK', drugEffectOnTarget: -1, diseaseGene: 'STAT3', diseaseDirection: 'UP',
    mechanismNote: 'ALK/MET inhibitor; EML4-ALK fusions signal through STAT3.',
  },
];
