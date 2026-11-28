import { describe, expect, it } from "vitest";

import { isSafeDataImageUrl, sanitizeSvg, validateImageFile } from "@/lib/svg-editor/sanitize";

describe("svg sanitising", () => {
  it("strips scripts, event handlers, foreignObject, external hrefs and javascript URLs", () => {
    const dirty = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="100" height="100">
      <script>alert(1)</script>
      <foreignObject><div xmlns="http://www.w3.org/1999/xhtml">x</div></foreignObject>
      <rect onload="alert(1)" x="0" y="0" width="10" height="10" fill="javascript:alert(1)"/>
      <image href="https://evil.test/x.png" x="0" y="0" width="5" height="5"/>
      <a xlink:href="javascript:alert(1)"><text>x</text></a>
    </svg>`;
    const clean = sanitizeSvg(dirty);
    expect(clean).not.toMatch(/<script|foreignObject|onload|javascript:|evil\.test/i);
    expect(clean).toContain("<rect");
    expect(clean).toContain("http://www.w3.org/2000/svg");
  });

  it("keeps internal clip references and embedded images", () => {
    const clean = sanitizeSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">
      <defs><clipPath id="safe"><rect width="10" height="10"/></clipPath></defs>
      <g clip-path="url(#safe)"><image href="data:image/png;base64,aGVsbG8="/></g>
    </svg>`);
    expect(clean).toContain("url(#safe)");
    expect(clean).toContain("data:image/png;base64,aGVsbG8=");
    expect(isSafeDataImageUrl("data:image/png;base64,aGVsbG8=")).toBe(true);
    expect(isSafeDataImageUrl("data:text/html;base64,abc")).toBe(false);
  });

  it("rejects malformed and non-SVG input with an actionable message", () => {
    expect(() => sanitizeSvg("<svg><unclosed>")).toThrow(/could not be read/);
    expect(() => sanitizeSvg("<html><body>hi</body></html>")).toThrow(/not an SVG/);
  });

  it("validates MIME type and size for imported images", () => {
    const png = new File([new Uint8Array([1])], "a.png", { type: "image/png" });
    const svg = new File(["<svg/>"], "a.svg", { type: "image/svg+xml" });
    const fake = new File(["x"], "a.exe", { type: "application/octet-stream" });
    expect(validateImageFile(png)).toBeNull();
    expect(validateImageFile(svg)).toBeNull();
    expect(validateImageFile(fake)).toMatch(/Import failed/);
    const huge = new File([new Uint8Array(2 * 1024 * 1024 + 1)], "big.png", { type: "image/png" });
    expect(validateImageFile(huge)).toMatch(/2 MB/);
  });
});
