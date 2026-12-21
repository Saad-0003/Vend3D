"use client";

import {
  Component,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import ProductViewer3D from "@/components/three/product-viewer-3d";

import capGlb from "@/assets/models/cap.glb";
import mugGlb from "@/assets/models/mug.glb";
import shirtGlb from "@/assets/models/shirt.glb";
import bottleGlb from "@/assets/models/bottle.glb";

const SHIRT_URL = shirtGlb;
// Hovering the hero preloads the other models so their first studio visit is instant.
const OTHER_MODEL_URLS = [capGlb, mugGlb, bottleGlb];
/** drei's autoRotateSpeed of 2 means one revolution per 30s; ~22s keeps it alive. */
const AUTO_ROTATE_SPEED = 2 / (22 / 30);
/** plan.md: colour updates tween over 300ms. */
const COLOUR_TWEEN_S = 0.3;
/** Pointer moves under this many px count as a click (colour cycle), not a drag. */
const CLICK_TOLERANCE_PX = 6;

/**
 * The hero's real-time shirt. Transparent canvas over the poster PNG (which
 * hero.tsx hides once this reports loaded) with a true 360° camera orbit: the
 * idle auto-spin resumes between drags, a full polar range views the shirt
 * from above and below, and a plain click cycles the body colourway.
 * Owned: three.js must never leak into the shared storefront bundle, so the
 * hero mounts this chunk through `next/dynamic` with `ssr: false`.
 */
export function HeroModel({
  turn,
  onLoaded,
  onFailed,
  color,
  onCycleColor,
}: {
  turn: number;
  onLoaded?: () => void;
  /** Tells the page to fall back to the poster when WebGL or the GLB fails. */
  onFailed?: () => void;
  /** Body colourway (hex) to apply to the shirt's `body` mesh. */
  color: string;
  /** A no-movement pointer-up is a click: the parent advances the colourway. */
  onCycleColor?: () => void;
}) {
  const [ready, setReady] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const click = useRef({ active: false, travelled: 0, lastX: 0, lastY: 0 });
  const othersPreloaded = useRef(false);
  const onFailedRef = useRef(onFailed);
  onFailedRef.current = onFailed;

  useEffect(() => {
    useGLTF.preload(SHIRT_URL);
  }, []);

  useEffect(() => {
    const controls = controlsRef.current;
    if (turn && controls) controls.setAzimuthalAngle(controls.getAzimuthalAngle() + Math.PI / 2);
  }, [turn]);

  const onCycleRef = useRef(onCycleColor);
  onCycleRef.current = onCycleColor;

  return (
    <SilentErrorBoundary onError={() => onFailedRef.current?.()}>
      <ProductViewer3D
        className={`absolute inset-0 [touch-action:pan-y] transition-opacity duration-300 ease-out [&_canvas]:[touch-action:pan-y] ${
          ready ? "opacity-100" : "opacity-0"
        }`}
        wrapperProps={{
          "aria-hidden": true,
          onPointerEnter: () => {
            if (othersPreloaded.current) return;
            othersPreloaded.current = true;
            for (const url of OTHER_MODEL_URLS) useGLTF.preload(url);
          },
          // OrbitControls consumes canvas drags; these wrapper handlers see the
          // same events by bubbling and are only used to tell click from drag.
          onPointerDown: (e) => {
            click.current = { active: true, travelled: 0, lastX: e.clientX, lastY: e.clientY };
          },
          onPointerMove: (e) => {
            if (!click.current.active) return;
            click.current.travelled += Math.abs(e.clientX - click.current.lastX) + Math.abs(e.clientY - click.current.lastY);
            click.current.lastX = e.clientX;
            click.current.lastY = e.clientY;
          },
          onPointerUp: () => {
            if (!click.current.active) return;
            click.current.active = false;
            if (click.current.travelled < CLICK_TOLERANCE_PX) onCycleRef.current?.();
          },
          onPointerCancel: () => {
            click.current.active = false;
          },
          onDoubleClick: () => controlsRef.current?.reset(),
        }}
        camera={{ fov: 30, position: [0, 0.35, 2.3] }}
        gl={{ alpha: true, antialias: true }}
        fallback={<NotifyUnavailable onUnavailable={() => onFailedRef.current?.()} />}
        autoRotate={!interacting}
        autoRotateSpeed={AUTO_ROTATE_SPEED}
        controlsRef={controlsRef}
        controlsProps={{
          target: [0, 0.02, 0],
          enableZoom: false,
          // Full vertical range: the camera may go over the top and under
          // the shirt (poles are trimmed to avoid a gimbal singularity).
          minPolarAngle: 0.2,
          maxPolarAngle: Math.PI - 0.2,
          onStart: () => setInteracting(true),
          onEnd: () => setInteracting(false),
        }}
      >
        <HeroLights />
        <ShirtRig
          color={color}
          onLoaded={() => {
            setReady(true);
            onLoaded?.();
          }}
        />
        <ContactShadows
          position={[0, -0.52, 0]}
          opacity={0.45}
          scale={2.6}
          blur={2.4}
          far={1.6}
          resolution={256}
          color="#050505"
        />
      </ProductViewer3D>
    </SilentErrorBoundary>
  );
}

class SilentErrorBoundary extends Component<
  { children: ReactNode; onError?: () => void },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch() {
    this.props.onError?.();
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** WebGL-missing is a fallback path, not an error, so it needs its own notice. */
function NotifyUnavailable({ onUnavailable }: { onUnavailable: () => void }) {
  useEffect(() => onUnavailable(), [onUnavailable]);
  return null;
}

function HeroLights() {
  const scene = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(new THREE.WebGLRenderer());
    const map = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    return map;
  }, []);
  useEffect(() => () => scene.dispose(), [scene]);

  return (
    <>
      <Environment map={scene} environmentIntensity={0.85} />
      <ambientLight intensity={0.3} />
      <directionalLight position={[2.5, 4, 3]} intensity={1.3} />
      <directionalLight position={[-3, 1.5, -2.5]} intensity={0.5} color="#d7e7ff" />
      <directionalLight position={[-2, -1, 1.5]} intensity={0.35} color="#c6f135" />
    </>
  );
}

function ShirtRig({
  color,
  onLoaded,
}: {
  color: string;
  onLoaded: () => void;
}) {
  const { scene } = useGLTF(SHIRT_URL);
  // Clone so unmount-time disposal never poisons drei's loader cache.
  const model = useMemo(() => scene.clone(true), [scene]);
  const group = useRef<THREE.Group>(null);

  const onLoadedRef = useRef(onLoaded);
  onLoadedRef.current = onLoaded;
  useEffect(() => {
    onLoadedRef.current();
  }, [model]);

  useLayoutEffect(() => {
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    const longest = Math.max(size.x, size.y, size.z) || 1;

    // Fit the raw asset to the hero viewport, then centre it for orbiting.
    model.scale.setScalar(1.15 / longest);
    const centred = new THREE.Box3().setFromObject(model).getCenter(new THREE.Vector3());
    model.position.sub(centred);
  }, [model]);

  // Body material takes the selected colourway while the model's other
  // materials stay intact.
  // Created once — later colourway changes tween this material, not replace it.
  const latestColor = useRef(color);
  latestColor.current = color;
  const bodyMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: latestColor.current,
        roughness: 0.5,
        metalness: 0.35,
      }),
    [],
  );
  useEffect(() => () => bodyMaterial.dispose(), [bodyMaterial]);
  useLayoutEffect(() => {
    const body = model.getObjectByName("body");
    if (body instanceof THREE.Mesh) body.material = bodyMaterial;
  }, [model, bodyMaterial]);

  const targetColor = useRef(new THREE.Color(color));
  useEffect(() => {
    targetColor.current.set(color);
  }, [color]);

  useFrame((_, delta) => {
    // Colourway tween keeps a click from snapping the body colour.
    bodyMaterial.color.lerp(targetColor.current, Math.min(1, delta / COLOUR_TWEEN_S));
  });

  // The camera orbits (OrbitControls); the shirt itself stays put.
  return (
    <group position={[0, -0.04, 0]} ref={group}>
      <primitive object={model} />
    </group>
  );
}
