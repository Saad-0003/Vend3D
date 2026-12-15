/**
 * Retry cadence for automatic connectivity checks. The first three gaps are
 * short enough to feel immediate, then settle at a ceiling so a dead network
 * is never polled aggressively.
 */
export const RECONNECT_DELAYS_MS = [2_000, 5_000, 10_000] as const;
export const MAX_RECONNECT_DELAY_MS = 30_000;

/** Delay before attempt `attempt` (0-based); everything past the list caps out. */
export function reconnectDelay(attempt: number): number {
  if (!Number.isFinite(attempt) || attempt < 0) return RECONNECT_DELAYS_MS[0];
  return RECONNECT_DELAYS_MS[attempt] ?? MAX_RECONNECT_DELAY_MS;
}
