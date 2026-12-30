import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Mesh, type Object3D } from "three";
import { advanceShirtMotion, clothModes, createShirtMotion } from "@/lib/studio/shirt-motion";

export function useShirtDrape(root: Object3D, enabled: boolean) {
  const rig = useMemo(() => {
    const body = root.getObjectByName("body");
    if (!(body instanceof Mesh) || body.morphTargetDictionary?.Drape === undefined) return null;
    return { body, motion: createShirtMotion() };
  }, [root]);

  useFrame(({ camera }, delta) => {
    if (!rig) return;
    const { body, motion } = rig;
    const { x, y, z } = camera.position;
    advanceShirtMotion(motion, Math.atan2(x, z), Math.atan2(y, Math.hypot(x, z)), delta, enabled);
    for (const key of clothModes) {
      const index = body.morphTargetDictionary?.[key];
      if (index !== undefined && body.morphTargetInfluences) {
        body.morphTargetInfluences[index] = motion[key].position;
      }
    }
  });
}
