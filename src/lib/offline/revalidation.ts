import type { CartLine } from "@/stores/cart-store";

/** What changed while the shopper was away, in plain words for the notice. */
export type CartChange =
  | { kind: "price"; name: string; fromCents: number; toCents: number }
  | { kind: "unavailable"; name: string };

/**
 * Recompute cart prices from current catalog truth and flag lines whose
 * product disappeared (the MVP's soft-delete "out of stock" case). Money stays
 * in integer cents; the cart store is updated with the returned lines.
 */
export function revalidateCart(
  lines: CartLine[],
  priceBySlug: Readonly<Record<string, number>>,
): { lines: CartLine[]; changes: CartChange[] } {
  const changes: CartChange[] = [];
  const next = lines.map((line) => {
    const current = priceBySlug[line.slug];
    if (current === undefined) {
      changes.push({ kind: "unavailable", name: line.name });
      return line;
    }
    if (current !== line.unitCents) {
      changes.push({
        kind: "price",
        name: line.name,
        fromCents: line.unitCents,
        toCents: current,
      });
      return { ...line, unitCents: current };
    }
    return line;
  });
  return { lines: next, changes };
}

export function describeCartChanges(changes: CartChange[]): string {
  if (changes.length === 0) return "";
  const prices = changes.filter((c) => c.kind === "price").length;
  const missing = changes.filter((c) => c.kind === "unavailable").length;
  const parts: string[] = [];
  if (prices > 0) parts.push(`${prices} ${prices === 1 ? "price" : "prices"} changed`);
  if (missing > 0)
    parts.push(`${missing} ${missing === 1 ? "item is" : "items are"} no longer available`);
  return `Cart updated while you were offline: ${parts.join(" and ")}. Review before checkout.`;
}
