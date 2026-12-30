import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MathUtils, Mesh, type Object3D } from "three";

/** Drive the Blender shape key with a damped spring as the view turns. */
export function useShirtDrape(root: Object3D, enabled: boolean) {
  const body = useMemo(() => root.getObjectByName("body"), [root]);
  const spring = useRef({ angle: 0, speed: 0, ready: false });
  useFrame(({ camera, clock }, delta) => {
    if (!(body instanceof Mesh)) return;
    const index = body.morphTargetDictionary?.Drape;
    const weights = body.morphTargetInfluences;
    if (index === undefined || !weights) return;

    const state = spring.current;
    if (!enabled) {
      weights[index] = 0;
      state.ready = false;
      state.speed = 0;
      return;
    }
    const dt = Math.min(delta, 1 / 30);
    const angle = Math.atan2(camera.position.x, camera.position.z);
    const turn = state.ready ? Math.sin(angle - state.angle) : 0;
    state.angle = angle;
    state.ready = true;

    const breeze = 0.22 * Math.sin(clock.elapsedTime * 1.9);
    const displacement = weights[index] ?? 0;
    const force = 52 * (breeze - displacement) - 8 * state.speed;
    state.speed += force * dt - MathUtils.clamp(turn * 8, -1, 1);
    weights[index] = MathUtils.clamp(displacement + state.speed * dt, -1, 1);
  });
}
