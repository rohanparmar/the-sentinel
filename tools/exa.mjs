const SEARCH_URL = 'https://api.exa.ai/search';
const REQUEST_TIMEOUT_MS = 30_000;

export class ExaRequestError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ExaRequestError';
    this.status = status;
  }
}

/** Developer research retrieval; never called by a robot control loop. */
export async function searchWeb(query, {
  apiKey = process.env.EXA_API_KEY,
  fetchImpl = globalThis.fetch,
} = {}) {
  if (typeof query !== 'string' || !query.trim()) {
    throw new ExaRequestError('Provide a non-empty search query.');
  }
  const key = typeof apiKey === 'string' ? apiKey.trim() : '';
  if (!key || /^(your_key|your_api_key_here|YOUR_EXA_API_KEY)$/i.test(key)) {
    throw new ExaRequestError('Set EXA_API_KEY in the ignored .env file or process environment.');
  }

  let response;
  try {
    response = await fetchImpl(SEARCH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': key },
      body: JSON.stringify({
        query: query.trim(),
        type: 'auto',
        contents: { highlights: true },
      }),
      // Do not forward credentials to a redirected origin.
      redirect: 'error',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    // Transport errors can contain request details: never print them verbatim.
    throw new ExaRequestError('Exa request failed: network error, redirect, or 30-second timeout.');
  }

  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    // Exclude the upstream error body, which can contain sensitive request data.
    throw new ExaRequestError(`Exa returned HTTP ${response.status}.`, response.status);
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new ExaRequestError('Exa returned unreadable JSON.');
  }
  if (!data || !Array.isArray(data.results)) {
    throw new ExaRequestError('Exa returned an unexpected search response.');
  }
  return data;
}
