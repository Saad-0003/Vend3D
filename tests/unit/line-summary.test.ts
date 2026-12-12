import { describe, expect, it } from "vitest";

import { lineSummary } from "@/lib/cart/line-summary";
import { getProductConfig } from "@/lib/products/config";
import { defaultConfiguration } from "@/lib/products/configuration";
import type { CartLine } from "@/stores/cart-store";

const product = getProductConfig("luna-glazed-mug")!;
const base = defaultConfiguration(product);

function line(configuration = base, slug = product.slug): CartLine {
  return {
    id: "line-1",
    slug,
    name: product.name,
    configuration,
    thumbnail: "",
    qty: 1,
    unitCents: product.priceCents,
  };
}

describe("lineSummary", () => {
  it("returns no chips for an unknown product", () => {
    expect(lineSummary(line(base, "not-a-product"))).toEqual([]);
  });

  it("maps swatches and finish bands to human labels", () => {
    const partId = product.parts[0]!.id;
    const swatch = product.parts[0]!.swatches[0]!;
    for (const [finish, label] of [
      [90, "Polished metal"],
      [75, "Gloss"],
      [50, "Satin"],
      [25, "Soft matte"],
      [5, "Matte"],
    ] as const) {
      const chips = lineSummary(
        line({ ...base, parts: { ...base.parts, [partId]: { color: swatch.hex, finish } } }),
      );
      expect(chips.map((c) => c.label)).toContain(swatch.name);
      expect(chips.some((c) => c.label === `Finish: ${label}`)).toBe(true);
    }
  });

  it("adds decal and engraving chips only when present", () => {
    const chips = lineSummary(
      line({
        ...base,
        decal: {
          name: "Logo",
          zone: "wrap",
          scale: 1,
          rotation: 0,
          offsetX: 0,
          offsetY: 0,
          avoidSeams: false,
        },
        engrave: { ...base.engrave, enabled: true, text: "  Hello  " },
      }),
    );
    expect(chips).toContainEqual({ key: "decal", label: "Decal · Logo" });
    expect(chips).toContainEqual({ key: "engrave", label: "Engraved “Hello”" });
  });

  it("ignores blank engraving", () => {
    const chips = lineSummary(line({ ...base, engrave: { ...base.engrave, enabled: true, text: "  " } }));
    expect(chips.some((c) => c.key === "engrave")).toBe(false);
  });
});
