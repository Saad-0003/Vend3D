import * as THREE from "three";
import { expect, it } from "vitest";
import { addFinishing, fabricCoordinates } from "@/components/studio/three/finishing";
import { disposePlaceholder } from "@/components/studio/three/placeholder-models";

it("adds bounded detail with editable part names and valid fabric coordinates", () => {
  const model = new THREE.Group();
  addFinishing(model, "mug");
  addFinishing(model, "bottle");
  expect(model.children.map((child) => child.name)).toEqual(["body", "lid", "lid"]);
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  for (const cap of [true, false]) {
    fabricCoordinates(geometry, cap);
    const uv = geometry.getAttribute("uv");
    expect(uv.count).toBe(geometry.getAttribute("position").count);
    expect(Array.from(uv.array).every(Number.isFinite)).toBe(true);
  }
  geometry.dispose();
  disposePlaceholder(model);
});
