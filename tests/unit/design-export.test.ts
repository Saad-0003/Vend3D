import { describe, expect, it, vi } from "vitest";

import { buildDesignExport, designExportFilename, downloadDesignJson } from "@/lib/orders/design-export";
import type { OrderItem, OrderRecord } from "@/lib/checkout/order";
import type { Configuration } from "@/lib/products/configuration";

const config = { version: 1, slug: "luna-glazed-mug" } as unknown as Configuration;
const item: OrderItem = {
  id: "item-abcdef123456",
  slug: "Luna Glazed Mug",
  name: "Luna Glazed Mug",
  configuration: config,
  qty: 2,
  unitCents: 2800,
};
const order = { id: "order-1" } as OrderRecord;

describe("design export", () => {
  it("builds a plain JSON payload with the minimum production fields", () => {
    const payload = buildDesignExport(order, item);
    expect(payload).toMatchObject({
      orderId: "order-1",
      itemId: item.id,
      product: "Luna Glazed Mug",
      quantity: 2,
      configuration: config,
    });
    expect(payload.exportedAt).toEqual(expect.any(String));
  });

  it("creates a safe, stable filename", () => {
    expect(designExportFilename(item)).toBe("luna-glazed-mug-123456.json");
  });

  it("triggers one download and revokes the object URL", () => {
    const create = vi.fn(() => "blob:test");
    const revoke = vi.fn();
    vi.stubGlobal("URL", { createObjectURL: create, revokeObjectURL: revoke });
    const click = vi.fn();
    const append = vi.fn();
    const remove = vi.fn();
    vi.spyOn(document, "createElement").mockReturnValue({
      click,
      remove,
      set href(_value: string) {},
      set download(_value: string) {},
    } as unknown as HTMLElement);
    vi.spyOn(document.body, "append").mockImplementation(append);

    downloadDesignJson(order, item);

    expect(create).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledTimes(1);
    expect(revoke).toHaveBeenCalledWith("blob:test");
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
});
