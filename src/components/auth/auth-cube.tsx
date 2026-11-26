"use client";

import type { ReactNode } from "react";
import { ContactShadows, Edges, Line } from "@react-three/drei";

import ProductViewer3D from "@/components/three/product-viewer-3d";

/**
 * The login/signup stage: a lime isometric cube with the Vend3D Y-mark on its
 * top face, built from primitives (no model download). The shared viewer gives
 * it lazy loading, damped drag-orbit, reduced-motion-aware auto-rotation and
 * the WebGL fallback supplied by the page.
 */
export function AuthCube({ fallback }: { fallback?: ReactNode }) {
  return (
    <ProductViewer3D
      className="relative size-64"
      camera={{ position: [0, 0.7, 4.2], fov: 35 }}
      gl={{ alpha: true, antialias: true }}
      autoRotate
      autoRotateSpeed={0.8}
      controlsProps={{
        enableZoom: false,
        minDistance: 3,
        maxDistance: 6,
        minPolarAngle: 0.25,
        maxPolarAngle: Math.PI / 1.8,
      }}
      fallback={fallback}
      skeleton={<div className="size-64 rounded-full bg-[var(--lime-glow)] blur-3xl" aria-hidden />}
    >
      <ambientLight intensity={0.75} />
      <directionalLight position={[3, 4, 3]} intensity={1.25} />
      <directionalLight position={[-3, 1.5, -2]} intensity={0.5} color="#c6f135" />
      <Cube />
      <ContactShadows position={[0, -1.25, 0]} opacity={0.4} scale={4} blur={2.5} far={3} />
    </ProductViewer3D>
  );
}

function Cube() {
  return (
    <group rotation={[0, -0.45, 0]}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[2, 2, 2]} />
        <meshStandardMaterial color="#a9c424" roughness={0.32} metalness={0.08} />
        <Edges scale={1.001} threshold={15} color="#111111" />
      </mesh>
      {/* Y mark on the top face (y = 1), in the same ink as the logo artwork. */}
      <Line
        points={[
          [-0.55, 1.012, -0.5],
          [0, 1.012, 0.05],
          [0.55, 1.012, -0.5],
        ]}
        color="#111111"
        lineWidth={2.5}
      />
      <Line
        points={[
          [0, 1.012, 0.05],
          [0, 1.012, 0.72],
        ]}
        color="#111111"
        lineWidth={2.5}
      />
    </group>
  );
}
