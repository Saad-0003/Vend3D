"use client";

import {
  Suspense,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type HTMLAttributes,
  type MutableRefObject,
  type ReactNode,
} from "react";
import { Canvas, type CanvasProps } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { useReducedMotion } from "framer-motion";

/**
 * The single WebGL shell for both 3D surfaces (hero and studio).
 *
 * It owns only the things the two viewers must agree on: the dynamic chunk's
 * canvas, the pixel-ratio cap, tone mapping, Suspense, the WebGL probe, and
 * damped/reduced-motion-aware controls. Camera framing, model rigs and the
 * stage-specific lighting stay in their existing components so the approved
 * look does not move (plan.md constraints: logic wiring only).
 */
export const VIEWER_DPR: [number, number] = [1, 1.75];

type OrbitProps = ComponentProps<typeof OrbitControls>;

export type ProductViewer3DProps = {
  children: ReactNode;
  camera: CanvasProps["camera"];
  gl?: CanvasProps["gl"];
  className?: string;
  wrapperProps?: HTMLAttributes<HTMLDivElement>;
  /** Default controls are on; the studio passes false and supplies its CameraRig. */
  controls?: boolean;
  controlsRef?: MutableRefObject<OrbitControlsImpl | null>;
  controlsProps?: Partial<OrbitProps>;
  autoRotate?: boolean;
  autoRotateSpeed?: number;
  /** Defaults to R3F's "always"; the auth panel pauses itself off-screen. */
  frameloop?: CanvasProps["frameloop"];
  onInteract?: () => void;
  onCreated?: CanvasProps["onCreated"];
  /** Shown while the WebGL probe runs / the model suspends. PNG poster for hero. */
  skeleton?: ReactNode;
  /** Shown when WebGL is unavailable. Small notice for studio, empty for hero. */
  fallback?: ReactNode;
};

/** Module-level: StrictMode remounts must not replay the canvas fade/probe. */
let webglKnown: boolean | null = null;

export function useViewerWebGL(): boolean | null {
  const [webgl, setWebgl] = useState<boolean | null>(webglKnown);
  useEffect(() => {
    if (webglKnown === null) {
      const probe = document.createElement("canvas");
      webglKnown = !!(probe.getContext("webgl2") || probe.getContext("webgl"));
    }
    setWebgl(webglKnown);
  }, []);
  return webgl;
}

const defaultOnCreated: NonNullable<CanvasProps["onCreated"]> = ({ gl }) => {
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.outputColorSpace = THREE.SRGBColorSpace;
};

export default function ProductViewer3D({
  children,
  camera,
  gl,
  className,
  wrapperProps,
  controls = true,
  controlsRef,
  controlsProps,
  autoRotate = false,
  autoRotateSpeed = 1,
  frameloop,
  onInteract,
  onCreated = defaultOnCreated,
  skeleton = null,
  fallback = null,
}: ProductViewer3DProps) {
  const reduced = !!useReducedMotion();
  const webgl = useViewerWebGL();
  const viewport = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const element = viewport.current;
    if (!element || !webgl || typeof IntersectionObserver === "undefined") return;
    let inView = true;
    const update = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = !!entry?.isIntersecting;
      update();
    });
    observer.observe(element);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [webgl]);

  if (webgl === null) return <>{skeleton}</>;
  if (webgl === false) return <>{fallback}</>;

  return (
    <div ref={viewport} className={className} {...wrapperProps}>
      <Canvas dpr={VIEWER_DPR} camera={camera} gl={gl} onCreated={onCreated} frameloop={visible ? frameloop : "never"}>
        <Suspense fallback={null}>{children}</Suspense>
        {controls ? (
          <OrbitControls
            makeDefault
            enablePan={false}
            enableDamping
            dampingFactor={0.08}
            minDistance={1.2}
            maxDistance={8}
            minPolarAngle={0.2}
            maxPolarAngle={Math.PI - 0.2}
            autoRotate={autoRotate && !reduced}
            autoRotateSpeed={autoRotateSpeed}
            onStart={onInteract}
            {...controlsProps}
            ref={controlsRef}
          />
        ) : null}
      </Canvas>
    </div>
  );
}
