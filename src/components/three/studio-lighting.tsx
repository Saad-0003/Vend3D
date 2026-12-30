"use client";

import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { PMREMGenerator } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export function StudioLighting({ environmentIntensity = 0.66 }: { environmentIntensity?: number }) {
  const { gl, scene } = useThree();
  useEffect(() => {
    const previous = scene.environment;
    const intensity = scene.environmentIntensity;
    const generator = new PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const target = generator.fromScene(room, 0.06);
    room.dispose();
    generator.dispose();
    scene.environment = target.texture;
    scene.environmentIntensity = environmentIntensity;
    return () => {
      scene.environment = previous;
      scene.environmentIntensity = intensity;
      target.dispose();
    };
  }, [gl, scene, environmentIntensity]);

  return (
    <>
      <hemisphereLight args={["#ffffff", "#c5c5cf", 0.55]} />
      <directionalLight position={[3, 4, 3]} intensity={1.3} />
      <directionalLight position={[-3, 2, -3]} intensity={2.45} color="#e5edff" />
      <directionalLight position={[-4, 1, 2]} intensity={0.48} />
    </>
  );
}
