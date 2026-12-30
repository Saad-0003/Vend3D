/**
 * Phase 2 seed data, derived from the shipped static catalog
 * (`src/lib/catalog.ts`) and studio config (`src/lib/products/config.ts`).
 *
 * This file is intentionally free of imports from those modules: the studio
 * config bundles GLB binaries through next's asset pipeline, which tsx cannot
 * load, so the values are mirrored here. A drift check against the catalog
 * lives in tests/unit/seed-data.test.ts so the two can never silently diverge.
 */

import type { ProductCategory, Prisma } from "@prisma/client";

export type SeedProduct = {
  slug: string;
  name: string;
  description: string;
  category: ProductCategory;
  basePriceCents: number;
  previewImageUrl: string;
  /** File inside `src/assets/3D` copied to `public/models` at seed time. */
  modelFile: string;
  customizableZones: Prisma.InputJsonValue;
};

/** UI category (catalog) → DB enum (ARCHITECTURE.md §5). */
export const CATEGORY_TO_DB: Record<string, ProductCategory> = {
  Apparel: "SHIRT",
  Drinkware: "MUG",
  Headwear: "CAP",
};

export const seedProducts: SeedProduct[] = [
  {
    slug: "heavyweight-boxy-tee",
    name: "Heavyweight Boxy Tee",
    description: "260 gsm combed cotton with a relaxed straight fit and dropped shoulders.",
    category: "SHIRT",
    basePriceCents: 4800,
    previewImageUrl: "/products/heavyweight-boxy-tee.png",
    modelFile: "shirt.glb",
    customizableZones: {
      parts: ["body"],
      decalZones: ["chest", "back"],
      engraveZones: [],
      extras: ["size"],
    },
  },
  {
    slug: "luna-glazed-mug",
    name: "Luna Glazed Mug",
    description: "Stoneware glazed by hand for a soft luna sheen.",
    category: "MUG",
    basePriceCents: 2800,
    previewImageUrl: "/products/luna-glazed-mug.png",
    modelFile: "mug.glb",
    customizableZones: {
      parts: ["body", "handle"],
      decalZones: ["wrap"],
      engraveZones: ["front"],
      extras: ["capacity"],
    },
  },
  {
    slug: "structured-6-panel-cap",
    name: "Structured 6-Panel Cap",
    description: "Six-panel cotton twill with a pre-curved brim.",
    category: "CAP",
    basePriceCents: 3600,
    previewImageUrl: "/products/structured-6-panel-cap.png",
    modelFile: "cap.glb",
    customizableZones: {
      parts: ["crown", "brim"],
      decalZones: ["front-panel"],
      engraveZones: [],
      extras: ["strap"],
    },
  },
  {
    slug: "insulated-steel-bottle",
    name: "Insulated Steel Bottle",
    description: "Vacuum-insulated brushed steel, 750 ml.",
    category: "BOTTLE",
    basePriceCents: 4200,
    previewImageUrl: "/products/insulated-steel-bottle.png",
    modelFile: "bottle.glb",
    customizableZones: {
      parts: ["body", "lid"],
      decalZones: ["front"],
      engraveZones: ["body"],
      extras: ["lid-finish"],
    },
  },
];

/** Upsert payloads keyed by slug — running the seed twice must be a no-op. */
export function productUpserts(): {
  slug: string;
  data: Prisma.ProductUncheckedUpdateInput;
}[] {
  return seedProducts.map((product) => ({
    slug: product.slug,
    data: {
      slug: product.slug,
      name: product.name,
      description: product.description,
      category: product.category,
      basePriceCents: product.basePriceCents,
      active: true,
      previewImageUrl: product.previewImageUrl,
      modelUrl: `/models/${product.modelFile}`,
      customizableZones: product.customizableZones,
    },
  }));
}
