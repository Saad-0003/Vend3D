import { describe, expect, it } from "vitest";

import {
  LID_GLOSS_METALNESS,
  METAL_MAX,
  metalnessForPart,
  metalnessFromFinish,
} from "@/lib/products/material";

describe("studio material metalness", () => {
  it("keeps matte and satin finishes non-metallic", () => {
    expect(metalnessFromFinish(0)).toBe(0);
    expect(metalnessFromFinish(40)).toBe(0);
    expect(metalnessFromFinish(85)).toBe(0);
  });

  it("ramps smoothly into metal at the gloss end", () => {
    expect(metalnessFromFinish(92)).toBeGreaterThan(0);
    expect(metalnessFromFinish(100)).toBe(METAL_MAX);
    expect(metalnessFromFinish(92)).toBeLessThan(metalnessFromFinish(100));
  });

  it("ignores non-finite values instead of poisoning the material", () => {
    expect(metalnessFromFinish(Number.NaN)).toBe(0);
  });

  it("maps the shipped bottle lid-finish option to a metal lid", () => {
    expect(metalnessForPart(30, "lid", "gloss")).toBe(LID_GLOSS_METALNESS);
    expect(metalnessForPart(30, "lid", "matte")).toBe(0);
    expect(metalnessForPart(30, "body", "gloss")).toBe(0);
  });
});
