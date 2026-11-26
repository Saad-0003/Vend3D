import { describe, expect, it } from "vitest";

import { defaultConfiguration } from "@/lib/products/configuration";
import { getProductConfig } from "@/lib/products/config";
import {
  clampQuantity,
  configurationKey,
  makeCustomization,
  parseCustomization,
  stableStringify,
} from "@/lib/products/customization";

const tee = getProductConfig("heavyweight-boxy-tee")!;
const config = defaultConfiguration(tee);

describe("shared product customization", () => {
  it("clamps quantity to 1..10 and falls back for non-finite input", () => {
    expect(clampQuantity(0)).toBe(1);
    expect(clampQuantity(3.6)).toBe(4);
    expect(clampQuantity(99)).toBe(10);
    expect(clampQuantity(Number.NaN)).toBe(1);
  });

  it("builds one typed configuration+quantity object", () => {
    const customization = makeCustomization(config, 2);
    expect(customization.configuration).toBe(config);
    expect(customization.quantity).toBe(2);
  });

  it("keys designs independently of object key order but not of values", () => {
    expect(stableStringify({ a: 1, b: 2 })).toBe(stableStringify({ b: 2, a: 1 }));
    const other = { ...config, parts: { ...config.parts, body: { color: "#ffffff", finish: 0 } } };
    expect(configurationKey(config)).toBe(configurationKey({ ...config }));
    expect(configurationKey(config)).not.toBe(configurationKey(other));
  });

  it("reads persisted customization but rejects an unknown config version", () => {
    expect(parseCustomization({ configuration: config, quantity: 3 })).toEqual({
      configuration: config,
      quantity: 3,
    });
    expect(parseCustomization({ configuration: { ...config, version: 99 }, quantity: 3 })).toBeNull();
    expect(parseCustomization(null)).toBeNull();
  });
});
