import { afterEach, describe, expect, it, vi } from "vitest";

import { CONNECTIVITY_ENDPOINT, checkConnectivity } from "@/lib/offline/connectivity";

describe("connectivity probe", () => {
  afterEach(() => vi.useRealTimers());

  it("accepts an ok response and bypasses caches and credentials", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    expect(await checkConnectivity(fetchMock as unknown as typeof fetch)).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(CONNECTIVITY_ENDPOINT),
      expect.objectContaining({ method: "GET", cache: "no-store", credentials: "omit" }),
    );
  });

  it("rejects a non-ok status and a thrown network error", async () => {
    expect(
      await checkConnectivity(vi.fn().mockResolvedValue({ ok: false }) as unknown as typeof fetch),
    ).toBe(false);
    expect(
      await checkConnectivity(
        vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch,
      ),
    ).toBe(false);
  });

  it("aborts a hung request after the timeout", async () => {
    vi.useFakeTimers();
    let signal: AbortSignal | undefined;
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      signal = init?.signal ?? undefined;
      return new Promise((_resolve, reject) => {
        signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    });

    const pending = checkConnectivity(fetchMock as unknown as typeof fetch, 100);
    await vi.advanceTimersByTimeAsync(100);
    expect(await pending).toBe(false);
    expect(signal?.aborted).toBe(true);
  });
});
