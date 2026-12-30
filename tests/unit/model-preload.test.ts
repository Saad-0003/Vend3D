import { expect, it } from "vitest";
import { allowModelPreload } from "@/lib/studio/model-preload";

it.each(["slow-2g", "2g", "3g"])("avoids speculative 3D downloads on %s", (effectiveType) => {
  expect(allowModelPreload({ effectiveType })).toBe(false);
});

it("respects save data even with a fast connection", () => {
  expect(allowModelPreload({ effectiveType: "4g", saveData: true })).toBe(false);
  expect(allowModelPreload({ effectiveType: "4g" })).toBe(true);
  expect(allowModelPreload()).toBe(true);
});
