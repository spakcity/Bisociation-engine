import { demoFixtureUrl } from './pairs'

/**
 * Load a precompiled decomposition fixture for a demo pair.
 * Skips PubChem and the decomposition LLM call; compile still runs live.
 */
export async function loadDemoFixture(id) {
  const res = await fetch(demoFixtureUrl(id))
  if (!res.ok) {
    throw new Error(`Demo fixture "${id}" is missing. Run npm run build:demo.`)
  }
  return res.json()
}
