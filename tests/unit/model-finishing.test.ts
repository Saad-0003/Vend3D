import { readFileSync } from "node:fs";
import { Box3, Mesh, Raycaster, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { expect, it } from "vitest";
import { productConfigs } from "@/lib/products/config";
import { clothModes } from "@/lib/studio/shirt-motion";

it.each(productConfigs)("loads the editable Blender parts for $slug", async (product) => {
  const file = (product.placeholder === "tee" ? "shirt" : product.placeholder) + ".glb";
  const bytes = readFileSync("src/assets/3D/" + file);
  expect(bytes.length).toBeLessThan(1.5 * 1024 * 1024);
  expect(bytes.equals(readFileSync("public/models/" + file))).toBe(true);
  expect(product.model.credit).toBeUndefined();
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, "");
  const size = new Box3().setFromObject(scene, true).getSize(new Vector3());
  scene.scale.setScalar((2.2 * product.model.scale) / Math.max(size.x, size.y, size.z));
  scene.position.sub(new Box3().setFromObject(scene, true).getCenter(new Vector3()));
  scene.updateMatrixWorld();

  for (const part of product.parts) {
    for (const name of part.meshNames) {
      const mesh = scene.getObjectByName(name);
      expect(mesh).toBeInstanceOf(Mesh);
      if (!(mesh instanceof Mesh)) throw new Error("Missing part " + name);
      const attributes = mesh.geometry.attributes;
      for (const key of ["normal", "color", "uv"]) {
        expect(attributes[key].count).toBe(attributes.position.count);
      }
      if (product.placeholder === "tee") {
        expect(size.x / size.y).toBeGreaterThan(1);
        expect(size.x / size.y).toBeLessThan(1.15);
        expect(Object.keys(mesh.morphTargetDictionary ?? {})).toEqual(clothModes);
        expect(mesh.morphTargetInfluences).toEqual([0, 0, 0, 0]);
        expect(mesh.geometry.morphAttributes.normal).toHaveLength(clothModes.length);
      }
    }
  }

  for (const zone of product.decal.zones) {
    const at = new Vector3(...zone.anchor.position);
    const normal = new Vector3(...zone.anchor.normal).normalize();
    const ray = new Raycaster(at.clone().add(normal), normal.negate());
    const [hit] = ray.intersectObject(scene);
    if (!hit) throw new Error("Decal misses the model at " + zone.id);
    expect(hit.object.name).toBe(zone.partId);
    expect(hit.point.distanceTo(at)).toBeLessThan(0.1);
  }
});
