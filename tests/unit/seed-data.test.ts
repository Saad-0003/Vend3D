import { describe, expect, it } from "vitest";

import { products } from "@/lib/catalog";
import { productConfigs } from "@/lib/products/config";

import { productUpserts, seedProducts } from "../../prisma/seed-data";

/**
 * Phase 2 drift guard: `prisma/seed-data.ts` mirrors the static catalog and
 * the studio config by hand (the config module bundles GLB binaries the seed
 * runner cannot import), so this test fails loudly the moment they diverge.
 */
describe("seed data mirrors the shipped catalog and studio config", () => {
  it("covers every catalog product, once, by slug", () => {
    expect(seedProducts.map((p) => p.slug).sort()).toEqual(products.map((p) => p.id).sort());
  });

  it("matches name, price and category for every product", () => {
    for (const seed of seedProducts) {
      const catalog = products.find((p) => p.id === seed.slug);
      const config = productConfigs.find((p) => p.slug === seed.slug);
      expect(catalog, seed.slug).toBeDefined();
      expect(config, seed.slug).toBeDefined();
      expect(seed.name).toBe(catalog!.name);
      expect(seed.basePriceCents).toBe(catalog!.priceCents);
      expect(seed.basePriceCents).toBe(config!.priceCents);
      expect(seed.previewImageUrl).toBe(catalog!.image);
      expect(seed.description).toBe(config!.description);
    }
  });

  it("maps every UI category to the right DB enum", () => {
    const mapping: Record<string, string> = {
      "heavyweight-boxy-tee": "SHIRT",
      "luna-glazed-mug": "MUG",
      "structured-6-panel-cap": "CAP",
      "insulated-steel-bottle": "BOTTLE",
    };
    for (const seed of seedProducts) {
      expect(seed.category, seed.slug).toBe(mapping[seed.slug]);
    }
  });

  it("declares customizable zones that exist in the studio config", () => {
    for (const seed of seedProducts) {
      const config = productConfigs.find((p) => p.slug === seed.slug)!;
      const zones = seed.customizableZones as {
        parts: string[];
        decalZones: string[];
        engraveZones: string[];
        extras: string[];
      };
      const partIds = config.parts.map((p) => p.id);
      for (const part of zones.parts) expect(partIds, seed.slug).toContain(part);
      for (const zone of zones.decalZones)
        expect(config.decal.zones.map((z) => z.id), seed.slug).toContain(zone);
      for (const zone of zones.engraveZones)
        expect(config.engrave.zones.map((z) => z.id), seed.slug).toContain(zone);
      for (const extra of zones.extras)
        expect(config.extras.map((e) => e.id), seed.slug).toContain(extra);
    }
  });

  it("references every product's real model file", () => {
    for (const seed of seedProducts) {
      expect(seed.modelFile).toMatch(/\.glb$/);
      expect(productUpserts().find((u) => u.slug === seed.slug)!.data.modelUrl).toBe(
        `/models/${seed.modelFile}`,
      );
    }
  });
});
