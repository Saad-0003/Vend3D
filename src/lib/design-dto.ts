import type { Configuration } from "@/lib/products/configuration";

/** Server shape for a saved design — matches the store's SavedDesign fields. */
export type DesignDTO = {
  id: string;
  name: string;
  slug: string;
  productName: string;
  configuration: Configuration;
  thumbnail: string;
  createdAt: string;
  updatedAt: string;
  orderedAt?: string;
};
