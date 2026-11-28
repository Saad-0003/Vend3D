import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/svg-editor/fonts", () => ({
  loadFont: vi.fn(async () => ({
    getAdvanceWidth: () => 120,
    getPath: () => ({ toPathData: () => "M0 0 L10 10 Z" }),
  })),
  prefetchFonts: vi.fn(async () => {}),
  fontCss: () => "sans-serif",
}));

import { documentToSvg, isOutsidePrintable, printWarnings, safeRect, sizeForZone } from "@/lib/svg-editor/export";
import { addNode, createDocument, nodeDefaults } from "@/lib/svg-editor/model";
import type { ShapeNode } from "@/lib/svg-editor/types";

describe("svg editor export", () => {
  it("derives printable-area sizes from each product zone", () => {
    expect(sizeForZone([1, 1])).toEqual({ width: 1024, height: 1024 });
    expect(sizeForZone([1, 0.7])).toMatchObject({ width: 1024 });
    expect(sizeForZone([0.6, 0.9])).toMatchObject({ height: 1024 });
  });

  it("exports a sanitized SVG with a safe-zone clip and text converted to paths", async () => {
    let state = createDocument("heavyweight-boxy-tee", "chest", 1024, 1024);
    state = addNode(state, { ...nodeDefaults("text", { x: 20, y: 20 }), text: "Hi" } as ShapeNode);
    const { svg, fontsMissing } = await documentToSvg(state, { texture: true });
    expect(fontsMissing).toBe(false);
    expect(svg).toContain('width="2048"');
    expect(svg).toContain("print-safe");
    expect(svg).toContain("M0 0 L10 10 Z");
    expect(svg).not.toContain("<text");
    expect(svg).not.toMatch(/<script|javascript:/i);
  });

  it("warns when artwork is outside the printable area and keeps an empty hint", () => {
    const state = createDocument("luna-glazed-mug", "wrap", 1024, 717);
    expect(safeRect(state).x).toBeGreaterThan(0);
    expect(printWarnings(state)).toEqual([]);
    const outside = addNode(state, { ...nodeDefaults("rect", { x: -50, y: 10 }), width: 20, height: 20 } as ShapeNode);
    expect(isOutsidePrintable(outside)).toBe(true);
    expect(printWarnings(outside)[0]).toMatch(/outside the safe print area/);
  });
});
