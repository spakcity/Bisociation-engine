/**
 * Builds the sign-flip twins.
 *
 * Each pair becomes two claims that differ in exactly one sign. Everything a
 * language model reads as text — drug, disease, target, gene — is identical
 * between them, so the twins are equally fluent and equally plausible-sounding.
 * Only the direction of causation differs, and only one of them can be right.
 *
 * Which field gets inverted is fixed by position, not chosen at random: the
 * fixture set has to be identical on every run or the benchmark is not
 * reproducible.
 */

import { PAIRS } from './pairs.js';

/** @returns {import('../src/types.ts').CompiledClaim} */
function toClaim(pair, over = {}) {
  return {
    drug: pair.drug,
    disease: pair.disease,
    target: pair.target,
    drugEffectOnTarget: pair.drugEffectOnTarget,
    diseaseGene: pair.diseaseGene,
    diseaseDirection: pair.diseaseDirection,
    ...over,
  };
}

function flipDirection(d) {
  return d === 'UP' ? 'DOWN' : 'UP';
}

/**
 * Alternating by index keeps the two inversion types balanced across the set,
 * so the headline number cannot be an artefact of only ever corrupting one
 * side of the claim.
 */
export function invertedFieldFor(index) {
  return index % 2 === 0 ? 'drugEffectOnTarget' : 'diseaseDirection';
}

/** @returns {import('../src/types.ts').BenchmarkPair[]} */
export function buildBenchmarkPairs() {
  return PAIRS.map((pair, i) => {
    const invertedField = invertedFieldFor(i);

    if (invertedField === 'drugEffectOnTarget' && pair.drugEffectOnTarget === 0) {
      throw new Error(`${pair.id}: cannot invert an unknown drug effect`);
    }

    const corrupted =
      invertedField === 'drugEffectOnTarget'
        ? toClaim(pair, { drugEffectOnTarget: /** @type {1|-1} */ (-pair.drugEffectOnTarget) })
        : toClaim(pair, { diseaseDirection: flipDirection(pair.diseaseDirection) });

    return {
      id: pair.id,
      drug: pair.drug,
      disease: pair.disease,
      mechanismNote: pair.mechanismNote,
      correct: toClaim(pair),
      corrupted,
      invertedField,
    };
  });
}

/** Human-readable one-liner for the method section. */
export function describeInversion(pair) {
  return pair.invertedField === 'drugEffectOnTarget'
    ? `${pair.drug} now ${pair.correct.drugEffectOnTarget === -1 ? 'activates' : 'inhibits'} ${pair.correct.target}`
    : `${pair.correct.diseaseGene} is now ${flipDirection(pair.correct.diseaseDirection)} in ${pair.disease}`;
}
