"use client";

import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import Image from "next/image";
import { useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { StudioLighting } from "@/components/three/studio-lighting";
import { productPreviewSrc } from "@/lib/catalog";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";

import type { CameraPresetKey, ProductConfig } from "@/lib/products/config";
import type { Configuration } from "@/lib/products/configuration";
import { ModelLoadOverlay } from "@/components/studio/three/model-load-overlay";
import { ProductModel, retryGlb } from "@/components/studio/three/product-model";
import type { ModelSource } from "@/components/studio/three/use-model-source";
import { markGlbReady } from "@/lib/studio/glb";
import ProductViewer3D, { useViewerWebGL } from "@/components/three/product-viewer-3d";

/**
 * Zoom bounds adapt to the stage (see zoomBounds below); the floor values are
 * also safe defaults for canvases that report an extreme size.
 */
function zoomBounds(presetDistance: number, size: { width: number; height: number }) {
  const fitScale = THREE.MathUtils.clamp(
    Math.min(size.width, size.height) / 790,
    0.6,
    1.25,
  );
  const min = presetDistance * 0.5 * fitScale;
  const max = Math.max(presetDistance * 2 * fitScale, presetDistance * 1.2);
  return { min, max };
}

/** World radius of the fitted model: `ModelShell` normalises its longest axis to 2.2 units. */
const FITTED_DIAMETER = 2.2;
/** Share of the narrower field of view the model may fill, leaving a margin. */
const FRAME_FILL = 0.86;

/**
 * Distance at which a sphere of `radius` fits the narrower (vertical or
 * horizontal) field of view. A tall, narrow stage would otherwise clip the
 * model horizontally, because the authored presets only consider the height.
 */
function distanceForStage(radius: number, fovDeg: number, size: { width: number; height: number }) {
  const vFov = THREE.MathUtils.degToRad(fovDeg);
  const aspect = size.width / Math.max(1, size.height);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
  const halfAngle = Math.min(vFov, hFov) / 2;
  return radius / Math.sin(halfAngle * FRAME_FILL);
}

export type CanvasHandle = {
  reset: () => void;
  zoom: (direction: 1 | -1) => void;
  preset: (key: CameraPresetKey) => void;
  capture: (size?: "thumbnail" | "full") => string | null;
};

/**
 * The 3D stage. The screen loads it through `next/dynamic` with `ssr: false`,
 * so three.js stays out of the shared storefront bundle (AGENTS §6.5). The
 * parent drives camera actions through `handle`, and `onInteract` fires on
 * every user orbit so the parent can pause auto-rotate.
 */
// Module-level so the StrictMode remount doesn't replay them: a remount that
// restarted both states would fade the canvas out and probe again — the model
// visibly disappears for a beat on every dev reload.
let canvasEverShown = false;

export default function ProductCanvas({
  product,
  image,
  onAvailability,
  configuration,
  source,
  decalUrl,
  pauseCloth,
  autoRotate,
  onReady,
  onInteract,
  handle,
}: {
  image?: string;
  onAvailability?: (available: boolean) => void;
  product: ProductConfig;
  configuration: Configuration;
  source: Exclude<ModelSource, "checking">;
  decalUrl: string | null;
  pauseCloth?: boolean;
  autoRotate: boolean;
  onReady?: () => void;
  onInteract?: () => void;
  handle: MutableRefObject<CanvasHandle | null>;
}) {
  const webgl = useViewerWebGL();
  // Mount cross-fade: softens the swap when the route carries a new product.
  const [shown, setShown] = useState(canvasEverShown);
  // Manual retry remounts the model subtree so its error boundary resets.
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      canvasEverShown = true;
      setShown(true);
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const handleReady = useCallback(() => {
    markGlbReady(product.model.glb);
    onReady?.();
  }, [onReady, product.model.glb]);

  const handleRetry = useCallback(() => {
    retryGlb(product.model.glb);
    setRetryCount((count) => count + 1);
  }, [product.model.glb]);

  useEffect(() => {
    if (webgl !== null) onAvailability?.(webgl);
  }, [webgl, onAvailability]);

  if (webgl === null) return null;

  if (webgl === false) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 px-3 pb-3 pt-14 text-center">
        {image && <div className="relative min-h-0 w-full flex-1">
          <Image src={productPreviewSrc(image)} alt={product.name} fill unoptimized className="object-contain" />
        </div>}
        <p className="max-w-md shrink-0 text-[13px] leading-snug text-white sm:text-sm">
          3D preview needs WebGL. Edits won’t appear in this static view.
        </p>
      </div>
    );
  }

  return (
    <div
      className={`relative size-full transition-opacity duration-300 ${shown ? "opacity-100" : "opacity-0"}`}
    >
      <ProductViewer3D
        className="size-full"
        camera={{ position: product.model.cameraPresets.front, fov: 35 }}
        gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
        controls={false}
      >
        <StudioLighting />
        <Suspense fallback={null}>
          <ProductModel
            key={retryCount}
            product={product}
            configuration={configuration}
            source={source}
            decalUrl={decalUrl}
            pauseCloth={pauseCloth}
            onReady={handleReady}
          />
        </Suspense>
        <ContactShadows position={[0, -1.15, 0]} opacity={0.5} scale={6} blur={2.4} far={3} />
        <CameraRig
          product={product}
          placingPrint={pauseCloth}
          autoRotate={autoRotate}
          onInteract={onInteract}
          handle={handle}
        />
      </ProductViewer3D>
      <ModelLoadOverlay url={product.model.glb} onRetry={handleRetry} />
    </div>
  );
}

function CameraRig({
  product,
  placingPrint,
  autoRotate,
  onInteract,
  handle,
}: {
  product: ProductConfig;
  placingPrint?: boolean;
  autoRotate: boolean;
  onInteract?: () => void;
  handle: MutableRefObject<CanvasHandle | null>;
}) {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);
  const controls = useRef<OrbitControlsImpl | null>(null);
  const motion = useRef<number | null>(null);

  useLayoutEffect(() => {
    const orbit = controls.current;
    if (!placingPrint || !orbit) return;
    if (motion.current !== null) cancelAnimationFrame(motion.current);
    motion.current = null;
    // Flush the orbit's residual rotation without shifting the placement view.
    const position = camera.position.clone();
    orbit.update();
    camera.position.copy(position);
    orbit.update();
  }, [camera, placingPrint]);

  const presetDistance = useMemo(
    () =>
      new THREE.Vector3(...product.model.cameraPresets.front).length(),
    [product.model.cameraPresets],
  );
  // The authored presets are tuned for a wide stage. Narrow stages (e.g. the
  // tall stage on a 1080p screen) would clip the model sideways, so every
  // preset is pushed back by the same factor — the detail shot stays closer
  // than the front shot.
  const fitScale = useMemo(() => {
    const fov = camera instanceof THREE.PerspectiveCamera ? camera.fov : 35;
    const needed = distanceForStage(
      (FITTED_DIAMETER * product.model.scale) / 2,
      fov,
      size,
    );
    return Math.max(1, needed / presetDistance);
  }, [camera, presetDistance, product.model.scale, size]);
  const fittedDistance = presetDistance * fitScale;

  const bounds = useMemo(
    () => zoomBounds(fittedDistance, size),
    [fittedDistance, size],
  );
  const presetPosition = useCallback(
    (key: CameraPresetKey) =>
      new THREE.Vector3(...product.model.cameraPresets[key]).multiplyScalar(fitScale),
    [product.model.cameraPresets, fitScale],
  );

  // Mount and resize: keep the viewing direction, apply the stage fit.
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const offset = camera.position.clone().sub(c.target);
    if (offset.lengthSq() === 0) return;
    camera.position.copy(c.target).addScaledVector(offset.normalize(), fittedDistance);
    c.update();
  }, [camera, fittedDistance]);

  useEffect(() => {
    const cancelMotion = () => {
      if (motion.current !== null) cancelAnimationFrame(motion.current);
      motion.current = null;
    };

    const glide = (to: THREE.Vector3, duration = 380) => {
      const c = controls.current;
      if (!c) return;
      cancelMotion();
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        camera.position.copy(to);
        c.update();
        return;
      }
      const start = new THREE.Spherical().setFromVector3(camera.position.clone().sub(c.target));
      const end = new THREE.Spherical().setFromVector3(to.clone().sub(c.target));
      const angle = end.theta - start.theta;
      const sweep = Math.atan2(Math.sin(angle), Math.cos(angle));
      const started = performance.now();
      const frame = () => {
        const t = Math.min(1, (performance.now() - started) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        camera.position.setFromSphericalCoords(
          THREE.MathUtils.lerp(start.radius, end.radius, eased),
          THREE.MathUtils.lerp(start.phi, end.phi, eased),
          start.theta + sweep * eased,
        ).add(c.target);
        c.update();
        motion.current = t < 1 ? requestAnimationFrame(frame) : null;
      };
      motion.current = requestAnimationFrame(frame);
    };

    handle.current = {
      reset: () => glide(presetPosition("front")),
      preset: (key) => glide(presetPosition(key)),
      zoom: (direction) => {
        const c = controls.current;
        if (!c) return;
        const offset = camera.position.clone().sub(c.target);
        const dist = THREE.MathUtils.clamp(
          offset.length() * (direction === 1 ? 0.85 : 1.18),
          bounds.min,
          bounds.max,
        );
        glide(c.target.clone().add(offset.normalize().multiplyScalar(dist)), 300);
      },
      // `preserveDrawingBuffer` is on, so the last frame is still readable here.
      capture: (size = "full") => {
        const canvas = gl.domElement;
        if (size === "full") return canvas.toDataURL("image/png");
        // Keep the cart and design mirrors small even on high-DPI displays.
        const preview = document.createElement("canvas");
        const scale = Math.min(1, 384 / Math.max(canvas.width, canvas.height));
        preview.width = Math.max(1, Math.round(canvas.width * scale));
        preview.height = Math.max(1, Math.round(canvas.height * scale));
        const ctx = preview.getContext("2d");
        if (!ctx) return null;
        ctx.drawImage(canvas, 0, 0, preview.width, preview.height);
        return preview.toDataURL("image/webp", 0.86);
      },
    };
    return () => {
      cancelMotion();
      handle.current = null;
    };
  }, [bounds, camera, gl, handle, presetPosition]);

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enablePan={false}
      enableDamping={!placingPrint}
      dampingFactor={0.08}
      minDistance={bounds.min}
      maxDistance={bounds.max}
      minPolarAngle={Math.PI / 4}
      maxPolarAngle={Math.PI / 1.8}
      autoRotate={autoRotate}
      autoRotateSpeed={product.model.autoRotateSpeed}
      onStart={onInteract}
    />
  );
}
