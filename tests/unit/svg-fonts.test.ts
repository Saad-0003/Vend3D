import { afterEach, describe, expect, it, vi } from "vitest";

import { fontCss, fontDescriptor, loadFont, prefetchFonts } from "@/lib/svg-editor/fonts";
import { EDITABLE_FONTS } from "@/lib/svg-editor/types";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("editor fonts", () => {
  it("falls back to the first curated font for an unknown id", () => {
    expect(fontDescriptor("not-a-font")).toEqual(EDITABLE_FONTS[0]);
    expect(fontCss("not-a-font")).toBe(EDITABLE_FONTS[0]!.css);
  });

  it("returns null and caches the failure when a font cannot be fetched", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 404 });
    vi.stubGlobal("fetch", fetchMock);
    const id = EDITABLE_FONTS[0]!.id;

    expect(await loadFont(id)).toBeNull();
    expect(await loadFont(id)).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("prefetches the curated list without throwing on failures", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500 }));
    await expect(prefetchFonts()).resolves.toBeUndefined();
  });
});
