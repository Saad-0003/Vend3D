import { describe, expect, it } from "vitest";

import {
  AUTH_MORPH_MS,
  AUTH_STATE_MS,
  AUTH_STATES,
  easeInOutCubic,
  stageFrameAt,
  stageFeatures,
  stageSwayAmplitude,
} from "@/lib/auth/stage-timeline";

describe("stageFrameAt", () => {
  it("walks the three states in order and loops", () => {
    expect(stageFrameAt(0)).toEqual({ state: 0, from: 2, morph: 0 });
    expect(stageFrameAt(AUTH_STATE_MS - 1)).toMatchObject({ state: 0, from: 2 });
    expect(stageFrameAt(AUTH_STATE_MS)).toEqual({ state: 1, from: 0, morph: 0 });
    expect(stageFrameAt(AUTH_STATE_MS * 2)).toEqual({ state: 2, from: 1, morph: 0 });
    expect(stageFrameAt(AUTH_STATE_MS * 3)).toEqual({ state: 0, from: 2, morph: 0 });
  });

  it("spends the first second of each state morphing, then holds", () => {
    expect(stageFrameAt(AUTH_MORPH_MS / 2).morph).toBeCloseTo(0.5);
    expect(stageFrameAt(AUTH_MORPH_MS).morph).toBe(1);
    expect(stageFrameAt(AUTH_MORPH_MS + 500).morph).toBe(1);
    expect(stageFrameAt(AUTH_STATE_MS - 1).morph).toBe(1);
  });

  it("clamps a paused or unset clock to the first frame", () => {
    const start = { state: 0, from: 2, morph: 0 };
    expect(stageFrameAt(-10)).toEqual(start);
    expect(stageFrameAt(Number.NaN)).toEqual(start);
    expect(stageFrameAt(Number.POSITIVE_INFINITY)).toEqual(start);
  });
});

describe("stageFeatures", () => {
  it("unfolds the logo, fills the bag, then packs both away", () => {
    expect(stageFeatures(stageFrameAt(1000))).toEqual({ bag: 0, tools: 0 });
    expect(stageFeatures(stageFrameAt(4500))).toEqual({ bag: 0.5, tools: 0 });
    expect(stageFeatures(stageFrameAt(5000))).toEqual({ bag: 1, tools: 0 });
    expect(stageFeatures(stageFrameAt(8500))).toEqual({ bag: 1, tools: 0.5 });
    expect(stageFeatures(stageFrameAt(9000))).toEqual({ bag: 1, tools: 1 });
    expect(stageFeatures(stageFrameAt(12500))).toEqual({ bag: 0.5, tools: 0.5 });
  });
});

describe("stageSwayAmplitude", () => {
  it("is widest in See it. and gentlest in Own it.", () => {
    expect(stageSwayAmplitude({ state: 0, from: 2, morph: 1 })).toBeCloseTo(0.95);
    expect(stageSwayAmplitude({ state: 2, from: 1, morph: 1 })).toBeCloseTo(0.16);
    expect(stageSwayAmplitude({ state: 2, from: 1, morph: 0.5 })).toBeCloseTo((0.55 + 0.16) / 2);
  });
});

describe("easeInOutCubic", () => {
  it("pins the ends and the midpoint and stays in range", () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBe(0.5);
    expect(easeInOutCubic(1)).toBe(1);
    expect(easeInOutCubic(-1)).toBe(0);
    expect(easeInOutCubic(2)).toBe(1);
  });
});

it("keeps the copy contract to three lines", () => {
  expect(AUTH_STATES).toHaveLength(3);
  expect(AUTH_STATES[0]).toBe("See it.");
  expect(AUTH_STATES[2]).toBe("Own it.");
});
