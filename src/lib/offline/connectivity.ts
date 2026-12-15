/**
 * Real connectivity probe. `navigator.onLine` only answers "is there a network
 * interface", not "can this app reach its own server", so every recovery is
 * confirmed here before the UI enables checkout again.
 */
export const CONNECTIVITY_TIMEOUT_MS = 5_000;
export const CONNECTIVITY_ENDPOINT = "/api/health";

export async function checkConnectivity(
  fetchImpl: typeof fetch = globalThis.fetch,
  timeoutMs = CONNECTIVITY_TIMEOUT_MS,
): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const bust = `t=${Date.now()}`;
    let response = await fetchImpl(`${CONNECTIVITY_ENDPOINT}?${bust}`, {
      method: "GET",
      cache: "no-store",
      credentials: "omit",
      headers: { "Cache-Control": "no-cache" },
      signal: controller.signal,
    });
    // An older deploy may not have the health route yet — probe the origin
    // itself rather than leaving the shopper stuck on the banner.
    if (!response.ok && response.status === 404) {
      response = await fetchImpl(`/?${bust}`, {
        method: "HEAD",
        cache: "no-store",
        credentials: "omit",
        signal: controller.signal,
      });
    }
    return response.ok;
  } catch {
    // Abort, DNS failure, CORS, offline — all mean "not connected".
    return false;
  } finally {
    clearTimeout(timer);
  }
}
