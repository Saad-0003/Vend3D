import { beforeEach, describe, expect, it } from "vitest";

import { getProductConfig } from "@/lib/products/config";
import { defaultConfiguration } from "@/lib/products/configuration";
import { selectCartCount, selectSubtotalCents, useCartStore } from "@/stores/cart-store";

const tee = getProductConfig("heavyweight-boxy-tee")!;
const configuration = defaultConfiguration(tee);
const line = {
  slug: tee.slug,
  name: tee.name,
  configuration,
  thumbnail: "",
  qty: 1,
  unitCents: tee.priceCents,
};

describe("cart store", () => {
  beforeEach(() => {
    useCartStore.setState({ lines: [], drawerOpen: false, pulse: 0, hydrated: true });
    localStorage.clear();
  });

  it("merges the same design into one line and keeps the qty within 1..10", () => {
    const first = useCartStore.getState().addLine(line);
    const second = useCartStore.getState().addLine({ ...line, qty: 2 });
    expect(second).toBe(first);
    const lines = useCartStore.getState().lines;
    expect(lines).toHaveLength(1);
    expect(lines[0]?.qty).toBe(3);
    useCartStore.getState().setQty(first, 99);
    expect(useCartStore.getState().lines[0]?.qty).toBe(10);
    useCartStore.getState().addLine({ ...line, qty: 8 });
    expect(useCartStore.getState().lines).toHaveLength(1);
  });

  it("keeps distinct designs as separate lines", () => {
    const other = {
      ...configuration,
      parts: { ...configuration.parts, body: { color: "#ffffff", finish: 0 } },
    };
    useCartStore.getState().addLine(line);
    useCartStore.getState().addLine({ ...line, configuration: other });
    expect(useCartStore.getState().lines).toHaveLength(2);
  });

  it("computes a live subtotal in integer cents and clears after checkout", () => {
    const mug = getProductConfig("luna-glazed-mug")!;
    useCartStore.getState().addLine({ ...line, qty: 2 });
    useCartStore.getState().addLine({
      ...line,
      slug: mug.slug,
      name: mug.name,
      configuration: defaultConfiguration(mug),
      unitCents: 2800,
    });
    const lines = useCartStore.getState().lines;
    expect(selectCartCount(lines)).toBe(3);
    expect(selectSubtotalCents(lines)).toBe(4800 * 2 + 2800);
    useCartStore.getState().clear();
    expect(useCartStore.getState().lines).toHaveLength(0);
    expect(selectSubtotalCents(useCartStore.getState().lines)).toBe(0);
  });

  it("removes a single line by id", () => {
    const id = useCartStore.getState().addLine(line);
    useCartStore.getState().removeLine(id);
    expect(useCartStore.getState().lines).toHaveLength(0);
  });
});

it("updates a cart line in place and refuses a silent overflow", () => {
  useCartStore.setState({ lines: [] });
  const cart = useCartStore.getState();
  const id = cart.addLine({ ...line, qty: 2 });
  const next = { ...line, qty: 2, configuration: { ...configuration, extras: { handle: true } } };
  expect(cart.replaceLine(id, next)).toBe(true);
  expect(cart.addLine({ ...next, qty: 9 })).toBe("");
  expect(cart.replaceLine("removed", next)).toBe(false);
  expect(useCartStore.getState().lines).toEqual([{ ...next, id }]);
});
