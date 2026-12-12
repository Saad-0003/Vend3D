import type { Configuration } from "@/lib/products/configuration";
import { configurationKey } from "@/lib/products/customization";
import type { CartLine } from "@/stores/cart-store";

/**
 * Cart lines have no config column in the MVP schema, so each line's validated
 * configuration is kept in a `Design` row named `Cart · …`. A full cart sync
 * must reuse those rows by (product, config) instead of creating a fresh one
 * every time — otherwise the design library fills with duplicates.
 */
export const CART_DESIGN_PREFIX = "Cart · ";

export function cartDesignName(productName: string): string {
  return `${CART_DESIGN_PREFIX}${productName}`.slice(0, 50);
}

/** Cart support rows are internal; they must never appear in the design library. */
export function isCartDesignName(name: string): boolean {
  return name.startsWith(CART_DESIGN_PREFIX);
}

/** Cart rows left over once a sync has placed its lines are safe to delete. */
export function unusedCartDesignIds<T extends { id: string }>(
  rows: T[],
  usedIds: ReadonlySet<string>,
): string[] {
  return rows.filter((row) => !usedIds.has(row.id)).map((row) => row.id);
}

export type CartDesignRow = {
  id: string;
  productId: string;
  config: unknown;
  thumbnailUrl?: string | null;
};

/**
 * Pure allocation: one existing design per line at most, keyed by product and
 * stable configuration. A `null` means the caller must create a new row.
 */
export function matchCartDesigns<T extends CartDesignRow>(
  lines: CartLine[],
  existing: T[],
  productIdFor: (slug: string) => string | undefined,
  parse: (config: unknown) => Configuration | null,
): (T | null)[] {
  const byKey = new Map<string, T>();
  for (const design of existing) {
    const config = parse(design.config);
    if (!config) continue;
    const key = `${design.productId}:${configurationKey(config)}`;
    if (!byKey.has(key)) byKey.set(key, design);
  }

  return lines.map((line) => {
    const productId = productIdFor(line.slug);
    if (!productId) return null;
    const key = `${productId}:${configurationKey(line.configuration)}`;
    const match = byKey.get(key) ?? null;
    // Two identical lines must not both point at the same design row.
    if (match) byKey.delete(key);
    return match;
  });
}
