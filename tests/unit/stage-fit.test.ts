import { describe, expect, it } from "vitest";

import { STAGE_FIT_MARGIN, stageFitDistance } from "@/lib/auth/stage-fit";

const FOV = 32;

describe("stageFitDistance", () => {
  it("leaves exactly the requested margin around the bounding sphere", () => {
    const distance = stageFitDistance({ radius: 1, fovDeg: FOV, aspect: 1, margin: STAGE_FIT_MARGIN });
    const half = (FOV * Math.PI) / 360;
    const angularRadius = Math.asin(1 / distance);
    // 14% of the frame empty: 7% per side.
    expect(Math.tan(angularRadius) / Math.tan(half)).toBeCloseTo(1 - 2 * STAGE_FIT_MARGIN, 6);
  });

  it("scales linearly with the bounding radius", () => {
    const one = stageFitDistance({ radius: 1, fovDeg: FOV, aspect: 1 });
    const two = stageFitDistance({ radius: 2, fovDeg: FOV, aspect: 1 });
    expect(two / one).toBeCloseTo(2, 8);
  });

  it("pulls back for a narrow canvas so the horizontal axis fits", () => {
    const wide = stageFitDistance({ radius: 1, fovDeg: FOV, aspect: 1.6 });
    const square = stageFitDistance({ radius: 1, fovDeg: FOV, aspect: 1 });
    const tall = stageFitDistance({ radius: 1, fovDeg: FOV, aspect: 0.6 });
    expect(wide).toBeCloseTo(square, 8);
    expect(tall).toBeGreaterThan(square);
  });

  it("pulls back with a larger margin", () => {
    const tight = stageFitDistance({ radius: 1, fovDeg: FOV, aspect: 1, margin: 0.02 });
    const loose = stageFitDistance({ radius: 1, fovDeg: FOV, aspect: 1, margin: 0.2 });
    expect(loose).toBeGreaterThan(tight);
  });

  it("never returns NaN for a zero-sized panel", () => {
    for (const aspect of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      const distance = stageFitDistance({ radius: 1, fovDeg: FOV, aspect });
      expect(Number.isFinite(distance)).toBe(true);
      expect(distance).toBeGreaterThan(1);
    }
  });
});
