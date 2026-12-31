"use client";

import { Suspense, useEffect, useRef, useState, type MutableRefObject } from "react";
import dynamic from "next/dynamic";
import {
  Maximize,
  Minimize,
  Minus,
  Pause,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Undo2,
  Camera,
} from "lucide-react";

import type { CanvasHandle } from "@/components/studio/three/product-canvas";
import { CAMERA_PRESET_LABELS } from "@/components/studio/camera-presets";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useActiveTool } from "@/components/ui/workspace";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { CameraPresetKey, ProductConfig } from "@/lib/products/config";
import type { Configuration } from "@/lib/products/configuration";
import type { ModelSource } from "@/components/studio/three/use-model-source";
import { isConfigurationDefault } from "@/lib/studio/dirty";
import { cn } from "@/lib/utils";

const ProductCanvas = dynamic(() => import("@/components/studio/three/product-canvas"), {
  ssr: false,
  loading: () => <Skeleton className="size-full rounded-none" />,
});

const PRESETS = Object.keys(CAMERA_PRESET_LABELS) as CameraPresetKey[];

export function StudioStage({
  product,
  image,
  configuration,
  source,
  decalUrl,
  autoRotate,
  reduced,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onReset,
  onToggleRotate,
  onInteract,
  handle,
}: {
  image?: string;
  product: ProductConfig;
  configuration: Configuration;
  source: Exclude<ModelSource, "checking"> | null;
  decalUrl: string | null;
  autoRotate: boolean;
  reduced: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;
  onToggleRotate: () => void;
  onInteract: () => void;
  handle: MutableRefObject<CanvasHandle | null>;
}) {
  const tool = useActiveTool();
  const placingPrint = product.placeholder === "tee" && tool === "decal";
  const [showTools, setShowTools] = useState(false);
  const [available, setAvailable] = useState(true);
  const placeholder = source === "placeholder";
  const stageRef = useRef<HTMLElement>(null);

  // Fullscreen state lives in the browser, not in React: Esc and the OS can
  // leave fullscreen without our button, so the icon follows `fullscreenchange`.
  const [fullscreen, setFullscreen] = useState(false);
  const [canFullscreen, setCanFullscreen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    const stage = stageRef.current;
    setCanFullscreen(
      typeof document !== "undefined" &&
        document.fullscreenEnabled === true &&
        typeof stage?.requestFullscreen === "function",
    );
    function onChange() {
      setFullscreen(document.fullscreenElement === stage);
    }
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      // Navigating away while fullscreen must not trap the next page in it.
      if (stage && document.fullscreenElement === stage) {
        void document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  async function toggleFullscreen() {
    const stage = stageRef.current;
    if (!stage) return;
    try {
      if (document.fullscreenElement === stage) await document.exitFullscreen();
      else await stage.requestFullscreen();
    } catch {
      // Denied by the browser or an iframe policy: leave the stage untouched.
    }
  }

  function resetStage() {
    handle.current?.reset();
    onReset();
  }

  function handleReset() {
    // Nothing to lose: reset the camera straight away. Otherwise confirm first,
    // because this also discards colour, finish, decal and engraving changes.
    if (isConfigurationDefault(product, configuration)) resetStage();
    else setConfirmReset(true);
  }

  return (
    <section
      ref={stageRef}
      aria-label={`${product.name} stage`}
      style={fullscreen ? { height: "100dvh" } : undefined}
      className="studio-stage relative flex size-full flex-col overflow-hidden bg-[var(--surface-1)]"
      data-fullscreen={fullscreen ? "true" : undefined}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_42%,#96979f,#53545e_56%,#25262b_85%)]"
      />

      <div
        className="relative min-h-0 flex-1"
        onWheelCapture={(event) => {
          // Let the page scroll to the order controls before OrbitControls consumes the wheel.
          if (!fullscreen && !event.altKey) event.stopPropagation();
        }}
      >
        <Suspense fallback={<Skeleton className="size-full rounded-none" />}>
          {source !== null ? (
            <ProductCanvas
              image={image}
              onAvailability={setAvailable}
              product={product}
              configuration={configuration}
              source={source}
              decalUrl={decalUrl}
              pauseCloth={placingPrint}
              autoRotate={autoRotate && !reduced && !placingPrint}
              onInteract={onInteract}
              handle={handle}
            />
          ) : (
            <Skeleton className="size-full rounded-none" />
          )}
        </Suspense>
      </div>

      {placeholder && available && (
        <span className="absolute top-14 left-3 bg-[var(--surface-2)] p-1 text-xs">
          Sample model
        </span>
      )}
      {available && (
        <select
          className="absolute top-2 left-2 h-11 max-w-28 rounded-full bg-[var(--surface-1)] px-3 text-sm text-white"
          aria-label="Camera view"
          value=""
          onChange={(event) => handle.current?.preset(event.target.value as CameraPresetKey)}
        >
          <option value="" disabled>
            View
          </option>
          {PRESETS.map((key) => (
            <option key={key} value={key}>
              {CAMERA_PRESET_LABELS[key]}
            </option>
          ))}
        </select>
      )}
      <div
        role="group"
        aria-label="Edit history"
        className="absolute top-2 right-2 flex rounded-full bg-[var(--surface-1)]/95"
      >
        <ToolButton label="Undo" disabled={!canUndo} onClick={onUndo}>
          <Undo2 className="size-4" strokeWidth={1.5} />
        </ToolButton>
        <ToolButton label="Redo" disabled={!canRedo} onClick={onRedo}>
          <Redo2 className="size-4" strokeWidth={1.5} />
        </ToolButton>
      </div>

      {!available && (
        <button
          type="button"
          onClick={handleReset}
          className="absolute top-2 left-2 min-h-11 rounded-full bg-[var(--surface-1)] px-4 text-sm"
        >
          Reset
        </button>
      )}
      {available && (
        <>
          <button
            type="button"
            aria-expanded={showTools}
            aria-controls="camera-tools"
            onClick={() => setShowTools(!showTools)}
            className="studio-tools-trigger absolute right-2 bottom-2 min-h-11 rounded-full bg-[var(--surface-1)] px-4 text-sm"
          >
            {showTools ? "Close" : "Tools"}
          </button>
          <div className="studio-camera-bar pointer-events-none relative flex shrink-0 flex-col items-center gap-1 px-2 pb-2 lg:gap-2 lg:pb-4">
            <div
              role="group"
              id="camera-tools"
              data-expanded={showTools}
              aria-label="Viewer controls"
              className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-[var(--surface-2)]/80 p-1 ring-1 ring-[var(--hairline-strong)] backdrop-blur-xl"
            >
              <ToolButton label="Reset" onClick={handleReset}>
                <RotateCcw className="size-4" strokeWidth={1.5} />
              </ToolButton>
              {!reduced && (
                <ToolButton
                  disabled={placingPrint}
                  label={placingPrint ? "Rotation paused while placing artwork" : autoRotate ? "Pause auto-rotate" : "Start auto-rotate"}
                  pressed={autoRotate && !placingPrint}
                  onClick={onToggleRotate}
                >
                  {autoRotate && !placingPrint ? (
                    <Pause className="size-4" strokeWidth={1.5} />
                  ) : (
                    <Play className="size-4" strokeWidth={1.5} />
                  )}
                </ToolButton>
              )}
              <ToolButton label="Zoom in" onClick={() => handle.current?.zoom(1)}>
                <Plus className="size-4" strokeWidth={1.5} />
              </ToolButton>
              <ToolButton label="Zoom out" onClick={() => handle.current?.zoom(-1)}>
                <Minus className="size-4" strokeWidth={1.5} />
              </ToolButton>
              <ToolButton
                label="Take screenshot"
                onClick={() => {
                  const url = handle.current?.capture();
                  if (!url) return;
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `${product.slug}.png`;
                  a.click();
                }}
              >
                <Camera className="size-4" strokeWidth={1.5} />
              </ToolButton>
              {canFullscreen ? (
                <ToolButton
                  label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                  pressed={fullscreen}
                  onClick={() => void toggleFullscreen()}
                >
                  {fullscreen ? (
                    <Minimize className="size-4" strokeWidth={1.5} />
                  ) : (
                    <Maximize className="size-4" strokeWidth={1.5} />
                  )}
                </ToolButton>
              ) : null}
            </div>
            <p className="studio-hint text-xs text-white">
              Drag to rotate · <span className="pointer-coarse:hidden">{fullscreen ? "Scroll" : "Alt + scroll"}</span>
              <span className="hidden pointer-coarse:inline">Pinch</span> to zoom
            </p>
            {product.model.credit ? (
              <a
                href={product.model.credit.url}
                target="_blank"
                rel="noreferrer"
                className="studio-credit pointer-events-auto text-xs text-white/85 underline-offset-2 hover:underline"
              >
                {product.model.credit.label}
              </a>
            ) : null}
          </div>
        </>
      )}
      <AlertDialog open={confirmReset} onOpenChange={setConfirmReset}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset all changes?</AlertDialogTitle>
            <AlertDialogDescription>
              Colour, finish, decal and engraving go back to this product&rsquo;s defaults. Undo
              brings them back.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                type="button"
                onClick={resetStage}
                className="h-11 rounded-full bg-[var(--lime)] px-5 text-[var(--ink)] hover:bg-[var(--lime)]/90"
              >
                Reset
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

function ToolButton({
  label,
  onClick,
  disabled,
  pressed,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  pressed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex size-11 shrink-0 items-center justify-center rounded-full text-[var(--muted)] transition-colors duration-300 hover:text-[var(--ivory)] disabled:pointer-events-none disabled:opacity-40",
        pressed && "text-[var(--lime)]",
      )}
    >
      {children}
    </button>
  );
}
