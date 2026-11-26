import { describe, expect, it } from "vitest";

import {
  CONFIGURATION_VERSION,
  ENGRAVE_COLOR_DEFAULT,
  configurationSchema,
} from "@/lib/products/configuration";

const valid = {
  version: CONFIGURATION_VERSION,
  slug: "luna-glazed-mug",
  parts: { body: { color: "#c6f135", finish: 80 }, handle: { color: "#1b1b1d", finish: 0 } },
  extras: { capacity: "15oz" },
  engrave: {
    enabled: true,
    text: "Luna",
    font: "serif",
    color: "#f2f0eb",
    depthMm: 0.12,
    sizePct: 70,
  },
  decal: {
    name: "logo.png",
    zone: "wrap",
    scale: 1,
    rotation: 90,
    offsetX: 0,
    offsetY: 0.5,
    avoidSeams: true,
  },
};

describe("configurationSchema (Phase 2: the DB's design-config contract)", () => {
  it("accepts a valid configuration", () => {
    const parsed = configurationSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
  });

  it("accepts a null decal", () => {
    const parsed = configurationSchema.safeParse({ ...valid, decal: null });
    expect(parsed.success).toBe(true);
  });

  it("defaults a missing engrave colour to the ivory etch", () => {
    const parsed = configurationSchema.parse({
      ...valid,
      engrave: { ...valid.engrave, color: undefined },
    });
    expect(parsed.engrave.color).toBe(ENGRAVE_COLOR_DEFAULT);
  });

  it("rejects an unknown version instead of crashing the reader", () => {
    const parsed = configurationSchema.safeParse({ ...valid, version: 99 });
    expect(parsed.success).toBe(false);
  });

  it("rejects a malformed hex colour", () => {
    const parsed = configurationSchema.safeParse({
      ...valid,
      parts: { body: { color: "lime-green", finish: 0 } },
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects text over the 40-char contract limit", () => {
    const parsed = configurationSchema.safeParse({
      ...valid,
      engrave: { ...valid.engrave, text: "x".repeat(41) },
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects out-of-range decal transform values", () => {
    const parsed = configurationSchema.safeParse({
      ...valid,
      decal: { ...valid.decal, scale: 5 },
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects an out-of-range finish", () => {
    const parsed = configurationSchema.safeParse({
      ...valid,
      parts: { body: { color: "#c6f135", finish: 150 } },
    });
    expect(parsed.success).toBe(false);
  });
});
