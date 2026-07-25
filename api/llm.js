// Server-side OpenAI relay.
//
// The browser previously called api.openai.com with VITE_OPENAI_API_KEY, which
// Vite inlines into the bundle — anyone who opened devtools on the deployed
// site had the key. This function holds it instead, so OPENAI_API_KEY must be
// set as a plain (non-VITE) environment variable and never reaches the client.
//
// The relay is deliberately thin: it forwards a chat-completions body and
// returns the response. It does not know what a hypothesis is. Prompts stay in
// src/api/ where they are reviewable alongside the code that parses them.

const OPENAI_URL = 'https://api.openai.com/v1/chat/completions'

/** Only these reach OpenAI. An open relay on a public URL is someone else's free inference. */
const ALLOWED_MODELS = new Set(['gpt-4o-mini', 'gpt-4o'])

const MAX_BODY_BYTES = 512 * 1024

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Use POST.' })
  }

  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) {
    return res.status(500).json({ error: 'OPENAI_API_KEY is not configured on the server.' })
  }

  const body = req.body
  if (body == null || typeof body !== 'object') {
    return res.status(400).json({ error: 'Expected a JSON body.' })
  }

  if (!ALLOWED_MODELS.has(body.model)) {
    return res.status(400).json({ error: `Model "${body.model}" is not allowed.` })
  }

  if (JSON.stringify(body).length > MAX_BODY_BYTES) {
    return res.status(413).json({ error: 'Request body too large.' })
  }

  try {
    const upstream = await fetch(OPENAI_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    })

    const text = await upstream.text()
    res.status(upstream.status)
    res.setHeader('Content-Type', 'application/json')
    return res.send(text)
  } catch (err) {
    return res.status(502).json({ error: `Upstream request failed: ${err.message}` })
  }
}
