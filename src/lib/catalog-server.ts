import type { Category } from "@/lib/catalog";

/**
 * Serializable row shape returned by the public catalog server action. UI
 * categories are used here so no Prisma enum crosses the client boundary.
 */
export type ServerProduct = {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: Exclude<Category, "All">;
  priceCents: number;
  image: string;
  modelUrl: string;
  zones: {
    customization?: import("@/lib/admin/product-schema").AdminCustomization;
    parts?: string[];
    decalZones?: string[];
    engraveZones?: string[];
    extras?: string[];
  };
  releasedAt: string;
  updatedAt: string;
};
