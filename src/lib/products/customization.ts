/**
 * The one typed customization object shared by the studio, cart and orders.
 * `Configuration` carries the visual settings; quantity is part of the
 * purchase intent rather than the design, so it lives here alongside it.
 * Keeping the pair in one place means a cart line and an order item can never
 * disagree about what the shopper configured.
 */

import type { Configuration } from "@/lib/products/configuration";
import { configurationSchema } from "@/lib/products/configuration";

export const CUSTOMIZATION_QTY_MIN = 1;
export const CUSTOMIZATION_QTY_MAX = 10;

export type ProductCustomization = {
  configuration: Configuration;
  quantity: number;
};

export function clampQuantity(quantity: number): number {
  const safe = Number.isFinite(quantity) ? Math.round(quantity) : CUSTOMIZATION_QTY_MIN;
  return Math.min(CUSTOMIZATION_QTY_MAX, Math.max(CUSTOMIZATION_QTY_MIN, safe));
}

export function makeCustomization(
  configuration: Configuration,
  quantity = CUSTOMIZATION_QTY_MIN,
): ProductCustomization {
  return { configuration, quantity: clampQuantity(quantity) };
}

/** Deterministic key for "same design" — object key order must not matter. */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  return `{${Object.keys(value as Record<string, unknown>)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify((value as Record<string, unknown>)[key])}`)
    .join(",")}}`;
}

/** Design identity only — quantity is deliberately excluded so cart lines merge. */
export function configurationKey(configuration: Configuration): string {
  return `${configuration.slug}:${stableStringify(configuration)}`;
}

/** Reads a persisted customization defensively; unknown versions get null. */
export function parseCustomization(raw: unknown): ProductCustomization | null {
  if (typeof raw !== "object" || raw === null) return null;
  const input = raw as Record<string, unknown>;
  const parsed = configurationSchema.safeParse(input.configuration);
  if (!parsed.success) return null;
  const quantity = typeof input.quantity === "number" ? input.quantity : CUSTOMIZATION_QTY_MIN;
  return makeCustomization(parsed.data, quantity);
}
