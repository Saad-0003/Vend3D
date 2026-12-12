import { describe, expect, it } from "vitest";

import {
  cartDesignName,
  isCartDesignName,
  matchCartDesigns,
  unusedCartDesignIds,
  type CartDesignRow,
} from "@/lib/cart/cart-designs";
import { getProductConfig } from "@/lib/products/config";
import { configurationSchema, defaultConfiguration } from "@/lib/products/configuration";
import type { CartLine } from "@/stores/cart-store";

const teeConfig = defaultConfiguration(getProductConfig("heavyweight-boxy-tee")!);
const mugConfig = defaultConfiguration(getProductConfig("luna-glazed-mug")!);
const productIds: Record<string, string> = {
  "heavyweight-boxy-tee": "p-tee",
  "luna-glazed-mug": "p-mug",
};

function line(slug: string, configuration = teeConfig, id = "line-1"): CartLine {
  return {
    id,
    slug,
    name: slug,
    configuration,
    thumbnail: "",
    qty: 1,
    unitCents: 1000,
  };
}

function existing(config: unknown, productId = "p-tee", id = "design-1"): CartDesignRow {
  return { id, productId, config };
}

function parse(config: unknown) {
  const result = configurationSchema.safeParse(config);
  return result.success ? result.data : null;
}

function match(lines: CartLine[], rows: CartDesignRow[]) {
  return matchCartDesigns(lines, rows, (slug) => productIds[slug], parse);
}

describe("cart design reuse", () => {
  it("reuses the same design rows on a repeated sync", () => {
    const allocations = match([line("heavyweight-boxy-tee")], [existing(teeConfig)]);
    expect(allocations).toHaveLength(1);
    expect(allocations[0]?.id).toBe("design-1");
  });

  it("creates a design when the configuration changed", () => {
    const changed = { ...teeConfig, engrave: { ...teeConfig.engrave, text: "Changed" } };
    expect(match([line("heavyweight-boxy-tee", changed)], [existing(teeConfig)])[0]).toBeNull();
  });

  it("does not reuse a design across products", () => {
    expect(match([line("luna-glazed-mug", mugConfig)], [existing(teeConfig)])[0]).toBeNull();
  });

  it("allocates each stored design at most once", () => {
    const allocations = match(
      [line("heavyweight-boxy-tee"), line("heavyweight-boxy-tee", teeConfig, "line-2")],
      [existing(teeConfig)],
    );
    expect(allocations).toEqual([expect.objectContaining({ id: "design-1" }), null]);
  });

  it("ignores stored rows with an invalid configuration", () => {
    expect(match([line("heavyweight-boxy-tee")], [existing({ nonsense: true })])[0]).toBeNull();
  });

  it("names cart designs within the 50-char DB limit", () => {
    expect(cartDesignName("Long product name that keeps going and going forever")).toHaveLength(50);
    expect(cartDesignName("Tee")).toBe("Cart · Tee");
  });

  it("keeps support rows out of the design library", () => {
    expect(isCartDesignName(cartDesignName("Tee"))).toBe(true);
    expect(isCartDesignName("My summer tee")).toBe(false);
  });

  it("finds cart designs left behind by removed lines", () => {
    const rows = [existing(teeConfig, "p-tee", "keep"), existing(mugConfig, "p-mug", "drop")];
    expect(unusedCartDesignIds(rows, new Set(["keep"]))).toEqual(["drop"]);
  });
});
