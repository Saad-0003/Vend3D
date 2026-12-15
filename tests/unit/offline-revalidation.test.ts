import { describe, expect, it } from "vitest";

import { describeCartChanges, revalidateCart, type CartChange } from "@/lib/offline/revalidation";
import type { CartLine } from "@/stores/cart-store";

function line(slug: string, name: string, unitCents: number): CartLine {
  return {
    id: slug,
    slug,
    name,
    configuration: {} as CartLine["configuration"],
    thumbnail: "",
    qty: 1,
    unitCents,
  };
}

describe("cart revalidation after reconnect", () => {
  it("keeps unchanged prices and leaves the cart untouched", () => {
    const lines = [line("tee", "Tee", 4800)];
    const result = revalidateCart(lines, { tee: 4800 });
    expect(result.changes).toEqual([]);
    expect(result.lines).toEqual(lines);
  });

  it("updates changed prices in integer cents and reports them", () => {
    const result = revalidateCart([line("tee", "Tee", 4800)], { tee: 5200 });
    expect(result.lines[0]?.unitCents).toBe(5200);
    expect(result.changes).toEqual([
      { kind: "price", name: "Tee", fromCents: 4800, toCents: 5200 },
    ]);
  });

  it("flags lines whose product is no longer in the catalog", () => {
    const result = revalidateCart([line("mug", "Mug", 2800)], { tee: 4800 });
    expect(result.lines[0]?.unitCents).toBe(2800);
    expect(result.changes).toEqual([{ kind: "unavailable", name: "Mug" }]);
  });

  it("describes mixed changes in friendly language", () => {
    const changes: CartChange[] = [
      { kind: "price", name: "Tee", fromCents: 4800, toCents: 5200 },
      { kind: "unavailable", name: "Mug" },
    ];
    expect(describeCartChanges(changes)).toBe(
      "Cart updated while you were offline: 1 price changed and 1 item is no longer available. Review before checkout.",
    );
    expect(describeCartChanges([])).toBe("");
  });
});
