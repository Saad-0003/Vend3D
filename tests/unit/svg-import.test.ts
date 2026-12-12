import { describe, expect, it } from "vitest";

import { importImage } from "@/lib/svg-editor/files";

const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="32" viewBox="0 0 64 32"><rect width="64" height="32" fill="#c6f135"/></svg>';

describe("importImage", () => {
  it("rejects unsupported files before reading them", async () => {
    const file = new File(["hello"], "notes.txt", { type: "text/plain" });
    await expect(importImage(file)).rejects.toThrow("Import failed: PNG/JPG/SVG under 2 MB only.");
  });

  it("sanitises and embeds an SVG with its dimensions", async () => {
    const file = new File([svg], "art.svg", { type: "image/svg+xml" });
    const result = await importImage(file);
    expect(result.name).toBe("art.svg");
    expect(result.width).toBe(64);
    expect(result.height).toBe(32);
    expect(result.src).toMatch(/^data:image\/svg\+xml;base64,/);
    expect(atob(result.src.split(",")[1]!)).toContain("<svg");
  });

  it("takes the viewBox ratio when width/height are missing", async () => {
    const file = new File([
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"></svg>',
    ], "ratio.svg", { type: "image/svg+xml" });
    const result = await importImage(file);
    expect(result.width).toBe(100);
    expect(result.height).toBe(50);
  });
});
