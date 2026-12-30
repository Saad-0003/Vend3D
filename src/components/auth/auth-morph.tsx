"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import * as THREE from "three";
import { RoundedBox } from "@react-three/drei";

import ProductViewer3D from "@/components/three/product-viewer-3d";
import {
  AUTH_MORPH_MS,
  stageFrameAt,
  stageFeatures,
  stageSwayAmplitude,
  type AuthStateIndex,
} from "@/lib/auth/stage-timeline";
import { STAGE_FOV_DEG, stageFitDistance } from "@/lib/auth/stage-fit";

const lime = new THREE.Color("#c6f135");
const porcelain = new THREE.Color("#fff7df");
const ink = "#19191e";

// The three spokes meet at the near corner of Vend3D's isometric cube.
function CubeMark() {
  return (
    <group>
      {Array.from({ length: 6 }, (_, index) => (
        <group key={index} rotation-z={(index * Math.PI) / 3}>
          <RoundedBox args={[0.07, 0.56, 0.048]} radius={0.022} position-x={0.43}>
            <meshStandardMaterial color={ink} />
          </RoundedBox>
        </group>
      ))}
      {[0, 1, 2].map((i) => (
        <group key={i} rotation-z={(i * Math.PI * 2) / 3}>
          <RoundedBox args={[0.062, 0.36, 0.048]} radius={0.022} position-y={-0.15}>
            <meshStandardMaterial color={ink} />
          </RoundedBox>
        </group>
      ))}
    </group>
  );
}

function Handle({ side }: { side: number }) {
  const curve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.47, 0, 0.04),
        new THREE.Vector3(-0.47, 0.42, 0.04),
        new THREE.Vector3(-0.34, 0.78, 0),
        new THREE.Vector3(0, 0.93, -0.04),
        new THREE.Vector3(0.34, 0.78, 0),
        new THREE.Vector3(0.47, 0.42, 0.04),
        new THREE.Vector3(0.47, 0, 0.04),
      ]),
    [],
  );
  return (
    <group position-z={side * 0.43} rotation-y={side === 1 ? 0 : Math.PI}>
      <mesh>
        <tubeGeometry args={[curve, 56, 0.057, 16, false]} />
        <meshStandardMaterial color="#494951" roughness={0.3} />
      </mesh>
      {[-0.47, 0.47].map((x) => (
        <mesh key={x} position={[x, 0, 0.036]}>
          <sphereGeometry args={[0.082, 24, 16]} />
          <meshStandardMaterial color={ink} roughness={0.35} />
        </mesh>
      ))}
    </group>
  );
}

function DrawingTools() {
  const bristles = useMemo(
    () =>
      [
        [0.11, 0],
        [0.135, 0.12],
        [0.13, 0.19],
        [0.105, 0.26],
        [0.05, 0.36],
        [0, 0.49],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
    [],
  );
  return (
    <>
      <group position-x={-0.54} rotation-z={0.38}>
        <mesh position-y={0.25}>
          <cylinderGeometry args={[0.1, 0.076, 1.1, 32]} />
          <meshStandardMaterial color="#ff6035" roughness={0.35} />
        </mesh>
        <mesh position-y={0.9}>
          <cylinderGeometry args={[0.112, 0.1, 0.32, 32]} />
          <meshStandardMaterial color="#dedde5" metalness={0.42} roughness={0.23} />
        </mesh>
        <mesh position-y={1.06}>
          <latheGeometry args={[bristles, 40]} />
          <meshStandardMaterial color="#ffb027" roughness={0.48} />
        </mesh>
      </group>
      <group position-x={0.49} rotation-z={-0.46}>
        <mesh position-y={0.27}>
          <cylinderGeometry args={[0.135, 0.135, 1.12, 6]} />
          <meshStandardMaterial color="#7470ff" />
        </mesh>
        <mesh position-y={0.95}>
          <cylinderGeometry args={[0.047, 0.135, 0.24, 6]} />
          <meshStandardMaterial color="#ffdaab" />
        </mesh>
        <mesh position-y={1.13}>
          <coneGeometry args={[0.047, 0.13, 6]} />
          <meshStandardMaterial color={ink} />
        </mesh>
      </group>
    </>
  );
}

function StageCamera({ radius }: { radius: number }) {
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera;
  const width = useThree((state) => state.size.width);
  const height = useThree((state) => state.size.height);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    if (width < 1 || height < 1) return;
    const aspect = width / height;
    const distance = stageFitDistance({ radius, fovDeg: camera.fov, aspect });
    camera.aspect = aspect;
    camera.position.set(0, 0, distance);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, height, invalidate, radius, width]);

  return null;
}

function StudioBag({
  reduced,
  onState,
}: {
  reduced: boolean;
  onState?: (state: AuthStateIndex) => void;
}) {
  const rig = useRef<THREE.Group>(null);
  const body = useRef<THREE.Mesh>(null);
  const material = useRef<THREE.MeshStandardMaterial>(null);
  const mark = useRef<THREE.Group>(null);
  const opening = useRef<THREE.Group>(null);
  const supplies = useRef<THREE.Group>(null);
  const lastState = useRef<AuthStateIndex | null>(null);
  const elapsed = useRef(AUTH_MORPH_MS / 1000);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => invalidate(), [invalidate, reduced]);

  useFrame((_, delta) => {
    if (
      !rig.current ||
      !body.current ||
      !material.current ||
      !mark.current ||
      !opening.current ||
      !supplies.current
    )
      return;
    if (!reduced) elapsed.current += Math.min(delta, 0.25);
    const time = reduced ? 0 : elapsed.current;
    const frame = stageFrameAt(reduced ? 9000 : time * 1000);
    const { bag, tools } = stageFeatures(frame);
    const sway = Math.sin(time * 1.15) * stageSwayAmplitude(frame);
    rig.current.rotation.set(
      0.46 - 0.26 * bag,
      0.69 - 1.1 * bag + 0.8 * tools + sway * 0.32,
      -0.09 * tools,
    );
    rig.current.position.y = Math.sin(time * 1.7) * 0.045 - bag * 0.32 - tools * 0.23;

    const depth = 1.49 - 0.63 * bag;
    body.current.scale.set(1.49 + 0.63 * bag, 1.49 + 0.24 * bag, depth);
    material.current.color.copy(lime).lerp(porcelain, bag - tools);
    mark.current.position.set(0, -0.09 * bag, depth / 2);
    mark.current.scale.setScalar(0.94 - 0.11 * bag + 0.12 * tools);
    opening.current.visible = bag > 0.001;
    opening.current.scale.set(bag, bag, 1);
    opening.current.position.y = body.current.scale.y / 2;
    supplies.current.visible = tools > 0.001;
    supplies.current.scale.setScalar(tools);
    if (lastState.current !== frame.state) {
      lastState.current = frame.state;
      onState?.(frame.state);
    }
  });

  return (
    <group ref={rig}>
      <RoundedBox ref={body} radius={0.087} smoothness={6}>
        <meshStandardMaterial ref={material} color={lime} roughness={0.39} toneMapped={false} />
      </RoundedBox>
      <group ref={mark}>
        <CubeMark />
      </group>
      <group ref={opening}>
        <RoundedBox args={[1.84, 0.04, 0.64]} radius={0.018} position-y={-0.016}>
          <meshStandardMaterial color={ink} />
        </RoundedBox>
        <group position-y={-0.21}>
          <Handle side={-1} />
          <Handle side={1} />
        </group>
        <group ref={supplies}>
          <DrawingTools />
        </group>
      </group>
    </group>
  );
}

export function AuthMorph({
  onState,
  fallback,
}: {
  onState?: (state: AuthStateIndex) => void;
  fallback?: ReactNode;
}) {
  const reduced = !!useReducedMotion();
  return (
    <div className="relative h-full w-full" aria-hidden>
      <ProductViewer3D
        className="h-full w-full"
        camera={{ position: [0, 0, 6], fov: STAGE_FOV_DEG, near: 0.1, far: 100 }}
        gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
        controls={false}
        frameloop={reduced ? "demand" : "always"}
        fallback={fallback}
        skeleton={null}
      >
        <StageCamera radius={1.85} />
        <hemisphereLight intensity={1.16} color="#f9fcff" groundColor="#848094" />
        <directionalLight position={[-3.5, 5, 4]} intensity={2.25} />
        <directionalLight position={[2, 3, -4]} intensity={3.5} color="#fffde4" />
        <directionalLight position={[2, 1, 4]} intensity={0.84} />
        <StudioBag reduced={reduced} onState={onState} />
      </ProductViewer3D>
    </div>
  );
}
