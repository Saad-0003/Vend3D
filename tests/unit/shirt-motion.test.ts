import { describe, expect, it } from "vitest";
import { advanceShirtMotion, clothModes, createShirtMotion } from "@/lib/studio/shirt-motion";

function turnAt(fps: number, direction = 1) {
  const motion = createShirtMotion();
  advanceShirtMotion(motion, 0, 0, 0, true);
  for (let i = 1; i <= fps / 3; i++) {
    advanceShirtMotion(motion, (direction * i * 4) / fps, 0, 1 / fps, true);
  }
  return motion;
}

describe("shirt motion", () => {
  it("responds to direction and lets the loose hem lag behind the body", () => {
    const right = turnAt(60);
    const left = turnAt(60, -1);
    expect(right.Drape.position).toBeGreaterThan(0.65);
    expect(left.Drape.position).toBeLessThan(-0.55);
    expect(right.Hem.position).toBeLessThan(right.Drape.position);
    expect(right.Ripple.position).toBeGreaterThan(0.15);
    const hem = right.Hem.position;
    for (let i = 0; i < 6; i++) advanceShirtMotion(right, 4 / 3, 0, 1 / 60, true);
    expect(right.Hem.position).toBeGreaterThan(hem);
    for (let i = 0; i < 180; i++) advanceShirtMotion(right, 4 / 3, 0, 1 / 60, true);
    expect(Math.abs(right.Drape.position)).toBeLessThan(0.16);
  });

  it("stays consistent across refresh rates and the orbit seam", () => {
    const slow = turnAt(30);
    const fast = turnAt(120);
    for (const key of clothModes) {
      expect(slow[key].position).toBeCloseTo(fast[key].position, 4);
    }
    const state = createShirtMotion();
    advanceShirtMotion(state, Math.PI - 0.001, 0, 1 / 60, true);
    advanceShirtMotion(state, -Math.PI + 0.001, 0, 1 / 60, true);
    expect(Math.abs(state.Drape.velocity)).toBeLessThan(0.12);
  });

  it("holds still during placement and ignores camera jumps on resume", () => {
    const state = turnAt(60);
    advanceShirtMotion(state, 1, 0, 0.01, false);
    for (const key of clothModes) {
      expect(state[key]).toEqual({ position: 0, velocity: 0 });
    }
    advanceShirtMotion(state, -2, 1, 1 / 60, true);
    expect(Math.abs(state.Sleeves.position)).toBeLessThan(0.01);
    for (let i = 0; i < 90; i++) {
      advanceShirtMotion(state, i, i / 10, i === 30 ? 2 : 1 / 15, true);
      for (const key of clothModes) expect(Math.abs(state[key].position)).toBeLessThanOrEqual(1);
    }
  });
});
