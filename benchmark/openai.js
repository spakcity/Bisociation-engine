/**
 * Thin OpenAI client for the scoring runs.
 *
 * Returns null rather than a number whenever a score cannot be obtained. A
 * failed call must never be quietly replaced with a mid-range guess: a
 * defaulted 5 would pull both arms toward each other and manufacture exactly
 * the result this benchmark is trying to test for.
 */

import {
  SCORING_MODEL,
  SCORING_SYSTEM_PROMPT,
  SCORING_TEMPERATURE,
  renderClaim,
} from './prompt.js';

const ENDPOINT = 'https://api.openai.com/v1/chat/completions';

export function apiKey() {
  const key = process.env.OPENAI_API_KEY ?? process.env.VITE_OPENAI_API_KEY;
  if (!key) throw new Error('Set OPENAI_API_KEY or VITE_OPENAI_API_KEY (try: node --env-file=.env ...)');
  return key;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** First integer 1-10 in the reply, or null if there isn't one. */
function parseScore(text) {
  const match = String(text ?? '').match(/\b(10|[1-9])\b/);
  return match ? Number(match[1]) : null;
}

/**
 * @param {import('../src/types.ts').CompiledClaim} claim
 * @returns {Promise<number|null>}
 */
export async function scoreClaim(claim, { key, attempts = 4 } = {}) {
  const body = JSON.stringify({
    model: SCORING_MODEL,
    temperature: SCORING_TEMPERATURE,
    max_tokens: 5,
    messages: [
      { role: 'system', content: SCORING_SYSTEM_PROMPT },
      { role: 'user', content: renderClaim(claim) },
    ],
  });

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body,
      });

      if (res.status === 429 || res.status >= 500) {
        await sleep(500 * 2 ** (attempt - 1));
        continue;
      }
      if (!res.ok) return null;

      const data = await res.json();
      const score = parseScore(data.choices?.[0]?.message?.content);
      if (score !== null) return score;
    } catch {
      await sleep(500 * 2 ** (attempt - 1));
    }
  }

  return null;
}

/** Runs `worker` over `items` with bounded concurrency, preserving order. */
export async function pool(items, limit, worker) {
  const results = new Array(items.length);
  let cursor = 0;

  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const i = cursor++;
      results[i] = await worker(items[i], i);
    }
  });

  await Promise.all(runners);
  return results;
}
