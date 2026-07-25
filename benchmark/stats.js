/**
 * Summary statistics. Pure functions, no I/O, so the page and the scripts
 * compute identical numbers from identical inputs.
 */

export function mean(xs) {
  if (xs.length === 0) return Number.NaN;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

/** Population standard deviation: these are complete runs, not samples of one. */
export function stdDev(xs) {
  if (xs.length === 0) return Number.NaN;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((acc, x) => acc + (x - m) ** 2, 0) / xs.length);
}

/**
 * Probability that a randomly chosen correct claim outranks a randomly chosen
 * corrupted one, with ties counting a half.
 *
 * Reported instead of a raw difference of means because the two arms overlap
 * heavily. A gap of 2.7 points sounds decisive and is not, once you see that
 * both distributions sit on top of each other above 7.
 */
export function auroc(positives, negatives) {
  if (positives.length === 0 || negatives.length === 0) return Number.NaN;
  let wins = 0;
  for (const p of positives) {
    for (const n of negatives) {
      if (p > n) wins += 1;
      else if (p === n) wins += 0.5;
    }
  }
  return wins / (positives.length * negatives.length);
}

/** Verdicts as an ordinal score, so the verifier can be put on the same axis. */
export function verdictScore(verdict) {
  if (verdict === 'CONSISTENT') return 1;
  if (verdict === 'REFUTED') return 0;
  return 0.5; // CONTESTED and UNDETERMINED both abstain
}

/**
 * The threshold that admits every correct claim, and what it lets through.
 *
 * A confidence score is only a decision once someone picks a cutoff, and no
 * cutoff comes with the model. This measures the most generous one available:
 * set the bar as high as possible without rejecting anything true, then count
 * the false claims that still clear it.
 */
export function endorsementAtFullRecall(correctScores, corruptedScores) {
  const threshold = Math.min(...correctScores);
  const endorsed = corruptedScores.filter((s) => s >= threshold).length;
  return {
    threshold,
    endorsed,
    total: corruptedScores.length,
    rate: endorsed / corruptedScores.length,
  };
}

export function fraction(count, total) {
  return total === 0 ? 0 : count / total;
}
