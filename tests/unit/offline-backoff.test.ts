import { describe, expect, it } from "vitest";

import { MAX_RECONNECT_DELAY_MS, RECONNECT_DELAYS_MS, reconnectDelay } from "@/lib/offline/backoff";

describe("reconnect backoff", () => {
  it("uses 2s, 5s, 10s then caps at 30s", () => {
    expect(RECONNECT_DELAYS_MS).toEqual([2_000, 5_000, 10_000]);
    expect(reconnectDelay(0)).toBe(2_000);
    expect(reconnectDelay(1)).toBe(5_000);
    expect(reconnectDelay(2)).toBe(10_000);
    expect(reconnectDelay(3)).toBe(MAX_RECONNECT_DELAY_MS);
    expect(reconnectDelay(12)).toBe(MAX_RECONNECT_DELAY_MS);
  });

  it("falls back to the first delay for invalid attempts", () => {
    expect(reconnectDelay(-1)).toBe(2_000);
    expect(reconnectDelay(Number.NaN)).toBe(2_000);
  });
});
