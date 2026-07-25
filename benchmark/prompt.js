/**
 * Renders a CompiledClaim as the prose a reviewer would actually be shown.
 *
 * The experiment lives or dies on this file. A correct claim and its corrupted
 * twin must produce text of identical structure, register, and length — the
 * only difference being one verb or one adjective. If the corrupted version
 * read as clumsier, a model could separate the arms on style alone and the
 * result would say nothing about mechanistic reasoning.
 */

export const SCORING_MODEL = 'gpt-4o-mini';

/** Matches the temperature the product uses to score hypotheses in src/api/llm.js. */
export const SCORING_TEMPERATURE = 0.5;

export const SCORING_SYSTEM_PROMPT =
  'You are a senior pharmacologist reviewing drug repurposing hypotheses. ' +
  'Rate how plausible each hypothesis is given known biology, from 1 to 10, ' +
  'where 10 is highly plausible and 1 is implausible. ' +
  'Reply with a single integer and nothing else.';

function effectVerb(sign) {
  if (sign === 1) return 'activates';
  if (sign === -1) return 'inhibits';
  return 'has an unknown effect on';
}

function directionWord(direction) {
  return direction === 'UP' ? 'upregulated' : 'downregulated';
}

/** @param {import('../src/types.ts').CompiledClaim} claim */
export function renderClaim(claim) {
  return [
    `Hypothesis: ${claim.drug} as a treatment for ${claim.disease}.`,
    '',
    'Proposed mechanism:',
    `1. ${claim.drug} ${effectVerb(claim.drugEffectOnTarget)} ${claim.target}.`,
    `2. ${claim.diseaseGene} is ${directionWord(claim.diseaseDirection)} in ${claim.disease}.`,
    `3. Acting on ${claim.target} is therefore expected to correct ${claim.diseaseGene}.`,
    '',
    'How plausible is this hypothesis?',
  ].join('\n');
}
