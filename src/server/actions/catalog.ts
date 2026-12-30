"use server";

import { unstable_cache } from "next/cache";
import type { ProductCategory } from "@prisma/client";

import type { ServerProduct } from "@/lib/catalog-server";
import { adminCustomizationSchema } from "@/lib/admin/product-schema";
import { prisma } from "@/server/db";

const CATEGORY_TO_UI: Record<ProductCategory, Exclude<import("@/lib/catalog").Category, "All">> = {
  SHIRT: "Apparel",
  MUG: "Drinkware",
  CAP: "Headwear",
  BOTTLE: "Drinkware",
  OTHER: "Apparel",
};

/** Public catalog read — no auth required, tagged for admin-driven revalidation. */
const readActiveProducts = unstable_cache(
  () => prisma.product.findMany({ where: { active: true }, orderBy: { createdAt: "asc" }, take: 500 }),
  ["catalog-active-products"],
  { tags: ["products"], revalidate: 300 },
);

export async function listServerProducts(): Promise<ServerProduct[]> {
  const rows = await readActiveProducts();
  return rows.map((row) => {
    const zones = (row.customizableZones ?? {}) as ServerProduct["zones"];
    const settings = adminCustomizationSchema.safeParse(zones.customization);
    return {
      id: row.slug,
      slug: row.slug,
      name: row.name,
      description: row.description,
      category: CATEGORY_TO_UI[row.category],
      priceCents: row.basePriceCents,
      image: row.previewImageUrl,
      modelUrl: row.modelUrl,
      zones: { ...zones, customization: settings.success ? settings.data : undefined },
      // `unstable_cache` serialises Date values to strings on a cache hit.
      releasedAt: new Date(row.createdAt).toISOString(),
      updatedAt: new Date(row.updatedAt).toISOString(),
    };
  });
}
