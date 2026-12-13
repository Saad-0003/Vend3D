"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import ProductViewer3D from "@/components/three/product-viewer-3d";
import {
  AUTH_MORPH_MS,
  easeInOutCubic,
  stageFrameAt,
  stageSolidness,
  stageSwayAmplitude,
  type AuthStateIndex,
} from "@/lib/auth/stage-timeline";
import { STAGE_FOV_DEG, stageFitDistance } from "@/lib/auth/stage-fit";

/**
 * The auth stage's object: one welded icosphere whose vertices are lerped
 * between three targets built from the same topology — a wireframe cube, an
 * organic blob, and a solid cube carrying the Vend3D Y. Matching vertex counts
 * (it is literally one geometry) is what makes the morph free of popping and
 * tearing.
 *
 * The camera is framed against the largest bounding sphere across all three
 * states, so a rotation or a morph can never leave the canvas.
 */

const LIME = "#c6f135";
const INK = "#0a0a0b";
const BASE_DETAIL = 3; // 642 welded vertices, 1280 faces: smooth, cheap.
const CUBE_POWER = 8; // L-p norm: 1 is a sphere, ∞ is a cube.

type Vec3 = readonly [number, number, number];
type Targets = [Float32Array, Float32Array, Float32Array];

type MorphData = {
  geometry: THREE.BufferGeometry;
  targets: Targets;
  radius: number;
};

function direction(x: number, y: number, z: number): Vec3 {
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
}

/** A rounded cube: the L8 ball of radius 1, so a face is flat and an edge is soft. */
function cubePoint([x, y, z]: Vec3, scale: number): Vec3 {
  const norm =
    Math.pow(
      Math.pow(Math.abs(x), CUBE_POWER) +
        Math.pow(Math.abs(y), CUBE_POWER) +
        Math.pow(Math.abs(z), CUBE_POWER),
      -1 / CUBE_POWER,
    ) * scale;
  return [x * norm, y * norm, z * norm];
}

/**
 * An organic form: continuous functions of the unit direction only, so the
 * closed mesh has no seam where it could crack open.
 */
function blobPoint([x, y, z]: Vec3): Vec3 {
  const wobble =
    0.1 * Math.sin(3.1 * x + 1.2) * Math.cos(2.7 * y - 0.4) +
    0.07 * Math.sin(4.3 * z + 2.2) +
    0.05 * Math.cos(5.1 * x - 3 * y);
  const radius = 1.02 + wobble;
  return [x * radius * 1.02, y * radius * 1.08, z * radius * 0.97];
}

function buildMorph(): MorphData {
  const source = new THREE.IcosahedronGeometry(1, BASE_DETAIL);
  // IcosahedronGeometry is non-indexed (vertices duplicated per face), which
  // would give flat shading and a visible seam. Weld it before deforming.
  const geometry = mergeVertices(source);
  source.dispose();

  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  const count = position.count;
  const targets: Targets = [
    new Float32Array(count * 3),
    new Float32Array(count * 3),
    new Float32Array(count * 3),
  ];
  let radius = 0;

  for (let i = 0; i < count; i += 1) {
    const unit = direction(position.getX(i), position.getY(i), position.getZ(i));
    const points: [Vec3, Vec3, Vec3] = [
      cubePoint(unit, 1.05),
      blobPoint(unit),
      cubePoint(unit, 1),
    ];

    for (let state = 0; state < 3; state += 1) {
      const point = points[state] as Vec3;
      (targets[state] as Float32Array).set(point, i * 3);
      radius = Math.max(radius, Math.hypot(point[0], point[1], point[2]));
    }
  }

  // Start in the "See it." state; the loop rewrites this on its first frame.
  position.array.set(targets[0]);
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();

  return { geometry, targets, radius };
}

/** The Vend3D Y, as a filled outline. No texture, so nothing can stretch. */
function buildLogo(): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.46, 0.62);
  shape.lineTo(-0.13, 0.62);
  shape.lineTo(0, 0.3);
  shape.lineTo(0.13, 0.62);
  shape.lineTo(0.46, 0.62);
  shape.lineTo(0.115, 0);
  shape.lineTo(0.115, -0.68);
  shape.lineTo(-0.115, -0.68);
  shape.lineTo(-0.115, 0);
  shape.closePath();
  return new THREE.ShapeGeometry(shape, 6);
}

/** Write one interpolated frame into the shared position buffer. */
function applyFrame(
  geometry: THREE.BufferGeometry,
  targets: Targets,
  from: AuthStateIndex,
  to: AuthStateIndex,
  t: number,
) {
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  const array = position.array as Float32Array;
  const a = targets[from];
  const b = targets[to];
  for (let i = 0; i < array.length; i += 1) {
    array[i] = (a[i] as number) + ((b[i] as number) - (a[i] as number)) * t;
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
}

/** Frames the camera against the shared bounding sphere on mount and resize. */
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

function MorphObject({
  data,
  reduced,
  onState,
}: {
  data: MorphData;
  reduced: boolean;
  onState?: (state: AuthStateIndex) => void;
}) {
  const logoGeometry = useMemo(buildLogo, []);

  const solidMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: LIME,
        roughness: 0.38,
        metalness: 0.06,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );
  const wireMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: LIME,
        wireframe: true,
        transparent: true,
        opacity: 1,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );
  const logoMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: INK,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );

  const group = useRef<THREE.Group>(null);
  const solidMesh = useRef<THREE.Mesh>(null);
  const wireMesh = useRef<THREE.Mesh>(null);
  const logoMesh = useRef<THREE.Mesh>(null);
  const elapsed = useRef(AUTH_MORPH_MS / 1000);
  const lastFrame = useRef("");
  const lastState = useRef<AuthStateIndex | null>(null);
  const invalidate = useThree((state) => state.invalidate);
  // A fresh callback from the page must not restart the reduced-motion effect.
  const stateCallback = useRef(onState);
  stateCallback.current = onState;

  useEffect(
    () => () => {
      solidMaterial.dispose();
      wireMaterial.dispose();
      logoGeometry.dispose();
      logoMaterial.dispose();
    },
    [logoGeometry, logoMaterial, solidMaterial, wireMaterial],
  );

  // Reduced motion: settle on the solid state, logo forward, no animation.
  useEffect(() => {
    if (!reduced) return;
    applyFrame(data.geometry, data.targets, 2, 2, 1);
    solidMaterial.opacity = 1;
    wireMaterial.opacity = 0;
    logoMaterial.opacity = 1;
    if (wireMesh.current) wireMesh.current.visible = false;
    if (solidMesh.current) solidMesh.current.visible = true;
    if (logoMesh.current) logoMesh.current.visible = true;
    if (group.current) group.current.rotation.set(0, 0, 0);
    lastState.current = 2;
    stateCallback.current?.(2);
    invalidate();
  }, [data, invalidate, logoMaterial, reduced, solidMaterial, wireMaterial]);

  useFrame((_, delta) => {
    if (reduced) return;

    // Clamp the delta: a resumed tab must not skip half the loop in one frame.
    elapsed.current += Math.min(delta, 0.05);
    const frame = stageFrameAt(elapsed.current * 1000);
    const eased = easeInOutCubic(frame.morph);
    const key = `${frame.from}:${frame.state}:${eased.toFixed(4)}`;
    if (key !== lastFrame.current) {
      applyFrame(data.geometry, data.targets, frame.from, frame.state, eased);
      lastFrame.current = key;
    }

    const solid = stageSolidness(frame);
    solidMaterial.opacity = solid;
    wireMaterial.opacity = 1 - solid;
    if (solidMesh.current) solidMesh.current.visible = solid > 0.005;
    if (wireMesh.current) wireMesh.current.visible = solid < 0.995;

    // The mark appears only once the cube has settled, so it never floats in
    // front of the organic form.
    const logoOpacity = Math.min(1, Math.max(0, (solid - 0.7) / 0.3));
    logoMaterial.opacity = logoOpacity;
    if (logoMesh.current) logoMesh.current.visible = logoOpacity > 0.005;

    const amplitude = stageSwayAmplitude(frame);
    const time = elapsed.current;
    if (group.current) {
      group.current.rotation.y = Math.sin(time * 0.55) * amplitude;
      group.current.rotation.x = Math.sin(time * 0.47 + 1.15) * (0.03 + amplitude * 0.05);
      group.current.rotation.z = Math.sin(time * 0.31 + 0.4) * 0.02;
    }

    if (lastState.current !== frame.state) {
      lastState.current = frame.state;
      stateCallback.current?.(frame.state);
    }
  });

  return (
    <group ref={group}>
      <mesh ref={solidMesh} geometry={data.geometry} material={solidMaterial} renderOrder={1} />
      <mesh ref={wireMesh} geometry={data.geometry} material={wireMaterial} renderOrder={2} />
      <mesh
        ref={logoMesh}
        geometry={logoGeometry}
        material={logoMaterial}
        position={[0, 0, 1.045]}
        renderOrder={3}
      />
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
  const host = useRef<HTMLDivElement>(null);
  const [onScreen, setOnScreen] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const data = useMemo(buildMorph, []);

  useEffect(() => () => data.geometry.dispose(), [data.geometry]);

  // Pause the render loop when the tab or the panel is not visible: a hidden
  // canvas has no frames to show, and this is what keeps the demo's GPU budget
  // for the studio screen.
  useEffect(() => {
    const element = host.current;
    if (!element) return;

    const syncTab = () => setTabVisible(document.visibilityState === "visible");
    syncTab();
    document.addEventListener("visibilitychange", syncTab);

    const observer = new IntersectionObserver(
      ([entry]) => setOnScreen(!!entry?.isIntersecting),
      { threshold: 0.01 },
    );
    observer.observe(element);

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", syncTab);
    };
  }, []);

  const active = onScreen && tabVisible;

  return (
    <div ref={host} className="relative h-full w-full" aria-hidden>
      <ProductViewer3D
        className="h-full w-full"
        camera={{ position: [0, 0, 6], fov: STAGE_FOV_DEG, near: 0.1, far: 100 }}
        gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
        controls={false}
        frameloop={reduced ? "demand" : active ? "always" : "never"}
        fallback={fallback}
        skeleton={null}
      >
        <StageCamera radius={data.radius} />
        <ambientLight intensity={0.9} />
        <directionalLight position={[3.5, 4.5, 5]} intensity={1.15} />
        <directionalLight position={[-4, 1.5, -3]} intensity={0.55} color={LIME} />
        <directionalLight position={[0, -3, 2]} intensity={0.25} />
        <MorphObject data={data} reduced={reduced} onState={onState} />
      </ProductViewer3D>
    </div>
  );
}
