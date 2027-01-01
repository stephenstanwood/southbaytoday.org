// Shared fetch helpers for generate-*.mjs scripts.
// Single User-Agent string + timeout defaults so all scraping is consistent
// and polite (see API Etiquette in CLAUDE.md).

export const UA = "SouthBaySignal/1.0 (stanwood.dev; public event aggregator)";

const TRANSIENT_STATUSES = new Set([408, 425, 429]);

function isTransientStatus(status) {
  return TRANSIENT_STATUSES.has(status) || status >= 500;
}

function retryAfterMs(response, now = Date.now()) {
  const value = response.headers.get("retry-after");
  if (!value) return null;

  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1_000;

  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - now) : null;
}

function defaultRetryReporter({ attempt, attempts, delayMs, reason }) {
  console.warn(
    `Transient fetch failure (${reason}); retrying ${attempt + 1}/${attempts} in ${delayMs}ms`,
  );
}

/**
 * GET a URL with bounded retries for temporary upstream failures. Callers
 * that need a raw response still own the stream after headers arrive.
 */
export async function fetchWithRetry(url, options) {
  return requestWithRetry(url, options);
}

async function requestWithRetry(
  url,
  {
    timeout = 20_000,
    headers = {},
    attempts = 3,
    baseDelayMs = 500,
    maxRetryDelayMs = 30_000,
    fetchImpl = globalThis.fetch,
    sleep = (delayMs) => new Promise((resolve) => setTimeout(resolve, delayMs)),
    onRetry = defaultRetryReporter,
  } = {},
  readBody,
) {
  const boundedAttempts = Math.max(1, Math.trunc(attempts));

  for (let attempt = 1; attempt <= boundedAttempts; attempt += 1) {
    const signal = AbortSignal.timeout(timeout);
    let response;
    let reason;
    let retryAfter = 0;

    try {
      response = await fetchImpl(url, { headers, signal });
      // Fetch resolves at the headers. Keep the same deadline and retry budget
      // through the body read for JSON and text callers.
      if (response.ok) return readBody ? await readBody(response) : response;
    } catch (caught) {
      const error = caught?.name === "AbortError" && signal.aborted ? signal.reason : caught;
      const bodyTransportError = error?.name === "TimeoutError" || error instanceof TypeError;
      if (attempt === boundedAttempts || error?.name === "AbortError" || (response && !bodyTransportError)) {
        throw error;
      }
      reason = response
        ? `${error.name} while reading response body`
        : error?.name || "network error";
    }

    if (reason === undefined) {
      const retryable = isTransientStatus(response.status) && attempt < boundedAttempts;
      if (!retryable && !readBody) return response;

      await response.body?.cancel().catch(() => {});
      if (!retryable) throw new Error(String(response.status));
      retryAfter = retryAfterMs(response) ?? 0;
      reason = response.status;
    }

    // Retry-After may only lengthen the wait, up to the configured cap.
    const delayMs = Math.min(Math.max(retryAfter, baseDelayMs * 2 ** (attempt - 1)), maxRetryDelayMs);
    onRetry({ attempt, attempts: boundedAttempts, delayMs, reason });
    await sleep(delayMs);
  }

  throw new Error("fetch retry loop exhausted");
}

export async function fetchJson(url, { timeout = 15_000, headers = {}, ...retry } = {}) {
  return requestWithRetry(url, {
    timeout,
    headers: { "User-Agent": UA, Accept: "application/json", ...headers },
    ...retry,
  }, (response) => response.json());
}

export async function fetchText(url, { timeout = 20_000, headers = {}, ...retry } = {}) {
  return requestWithRetry(url, {
    timeout,
    headers: { "User-Agent": UA, ...headers },
    ...retry,
  }, (response) => response.text());
}
