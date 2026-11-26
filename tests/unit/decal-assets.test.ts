import { beforeEach, describe, expect, it } from "vitest";

import {
  clearDecalAsset,
  getDecalAsset,
  rememberDecalAsset,
  setDecalAsset,
} from "@/lib/products/decal-assets";

const dataUrl = "data:image/png;base64,iVBORw0KGgo=";

describe("decal artwork registry", () => {
  beforeEach(() => {
    localStorage.clear();
    clearDecalAsset("heavyweight-boxy-tee");
  });

  it("keeps the live artwork for the current session", () => {
    setDecalAsset("heavyweight-boxy-tee", { url: dataUrl, name: "logo.png", mime: "image/png" });
    expect(getDecalAsset("heavyweight-boxy-tee", "logo.png")?.url).toBe(dataUrl);
    expect(getDecalAsset("heavyweight-boxy-tee", "other.png")).toBeUndefined();
  });

  it("restores artwork by decal name after the live map is gone", () => {
    setDecalAsset("heavyweight-boxy-tee", { url: dataUrl, name: "logo.png", mime: "image/png" });
    rememberDecalAsset("heavyweight-boxy-tee", "logo.png", dataUrl, "image/png");
    const restored = getDecalAsset("heavyweight-boxy-tee", "logo.png");
    expect(restored?.dataUrl).toBe(dataUrl);
    expect(restored?.mime).toBe("image/png");
  });

  it("clears persisted artwork when the decal is removed", () => {
    setDecalAsset("heavyweight-boxy-tee", { url: dataUrl, name: "logo.png", mime: "image/png" });
    rememberDecalAsset("heavyweight-boxy-tee", "logo.png", dataUrl, "image/png");
    clearDecalAsset("heavyweight-boxy-tee");
    expect(localStorage.getItem("vend3d-decal-assets")).toBe("{}");
  });

  it("never throws when localStorage is full", () => {
    const huge = "data:image/png;base64," + "x".repeat(5 * 1024 * 1024);
    expect(() =>
      rememberDecalAsset("heavyweight-boxy-tee", "huge.png", huge, "image/png"),
    ).not.toThrow();
  });
});
