import { beforeEach, describe, expect, it } from "vitest";
import { act } from "@testing-library/react";

import { getProductConfig } from "@/lib/products/config";
import { defaultConfiguration } from "@/lib/products/configuration";
import { getConfiguratorStore, selectTotalCents } from "@/stores/configurator-store";

const base = getProductConfig("heavyweight-boxy-tee")!;
const product = { ...base, slug: "test-configurator-store" };

describe("configurator store", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("reuses one store per slug", () => {
    expect(getConfiguratorStore(product)).toBe(getConfiguratorStore({ ...product }));
  });

  it("initialises from the colour param once", () => {
    const store = getConfiguratorStore(product);
    const before = store.getState().history.present;
    act(() => store.getState().init(product, "signal"));
    const after = store.getState().history.present;
    expect(store.getState().hydrated).toBe(true);
    expect(after.parts["body"]?.color).toBe("#c6f135");
    expect(after).not.toEqual(before);

    const frozen = after;
    act(() => store.getState().init(product, "onyx"));
    expect(store.getState().history.present).toEqual(frozen);
  });

  it("commits updates and supports undo/redo", () => {
    const store = getConfiguratorStore(product);
    act(() => store.getState().init(product, null));
    const start = store.getState().history.present;
    const next = {
      ...start,
      parts: { ...start.parts, body: { color: "#ff0000", finish: start.parts["body"]?.finish ?? 0 } },
    };
    act(() => store.getState().update(product, next));
    expect(store.getState().history.present.parts["body"]?.color).toBe("#ff0000");
    expect(store.getState().history.past.length).toBe(1);

    act(() => store.getState().undo());
    expect(store.getState().history.present.parts["body"]?.color).not.toBe("#ff0000");
    act(() => store.getState().redo());
    expect(store.getState().history.present.parts["body"]?.color).toBe("#ff0000");
  });

  it("clamps quantity and resets to defaults", () => {
    const store = getConfiguratorStore(product);
    act(() => store.getState().setQuantity(99));
    expect(store.getState().quantity).toBe(10);
    act(() => store.getState().setQuantity(-3));
    expect(store.getState().quantity).toBe(1);

    const changed = defaultConfiguration(product);
    changed.engrave.enabled = true;
    act(() => store.getState().update(product, changed));
    act(() => store.getState().reset(product));
    expect(store.getState().history.present).toEqual(defaultConfiguration(product));
  });

  it("computes a quantity-aware total in cents", () => {
    expect(selectTotalCents(product, 3)).toBe(product.priceCents * 3);
  });
});

it("separates owners and honors a new explicit color on the same product", () => {
  const a = getConfiguratorStore(product, "a");
  const b = getConfiguratorStore(product, "b");
  a.getState().init(product, "signal", undefined, true);
  expect(a.getState().history.present).not.toEqual(b.getState().history.present);
  a.getState().init(product, "onyx", undefined, true);
  expect(a.getState().history.present.parts.body?.color).not.toBe("#c6f135");
  expect(a.getState().history.past).toEqual([]);
});
