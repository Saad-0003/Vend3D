"use client";

import Image from "next/image";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

import { AUTH_STATES, type AuthStateIndex } from "@/lib/auth/stage-timeline";
import { cn } from "@/lib/utils";

/** EASE — the single curve the whole system animates on. */
const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * The dark stage shared by `/login` and `/signup`: one real-time object that
 * morphs through the three landing lines, with the headline read from the same
 * clock. The stage is a flex column — the canvas takes the space between the
 * "Realtime 3D studio" label and the headline, so the camera fit always has a
 * definite box to fill and nothing can crowd the copy.
 */

/** A static logo stands in while the 3D chunk loads or when WebGL is absent. */
function StagePoster() {
  return (
    <div data-testid="auth-stage-poster" className="grid size-full place-items-center">
      <div className="absolute size-48 rounded-full bg-[var(--lime-glow)] blur-3xl" aria-hidden />
      <Image
        src="/brand/logo-mark.png"
        alt=""
        aria-hidden
        width={376}
        height={409}
        priority
        sizes="160px"
        className="relative h-32 w-auto opacity-90"
      />
    </div>
  );
}

/** three.js stays in its own chunk; the static mark covers loading and failure. */
const MorphStage = dynamic(
  () => import("@/components/auth/auth-morph").then((module) => module.AuthMorph),
  { ssr: false, loading: () => <StagePoster /> },
);

export function AuthStage() {
  const reduced = !!useReducedMotion();
  const [phase, setPhase] = useState<AuthStateIndex>(0);
  const [allLit, setAllLit] = useState(false);

  useEffect(() => {
    // Reduced motion shows the settled solid state with every line lit, so the
    // copy never depends on an animation the visitor opted out of.
    setAllLit(reduced);
  }, [reduced]);

  const handleState = useCallback((state: AuthStateIndex) => setPhase(state), []);

  return (
    <div
      data-testid="auth-stage"
      className="relative hidden min-h-0 flex-col gap-[var(--auth-stage-gap,1rem)] overflow-hidden rounded-[var(--card-radius)] border border-[var(--hairline)] bg-[var(--surface-1)] p-[var(--auth-stage-pad,2rem)] [box-shadow:var(--inner-highlight)] min-[900px]:flex"
    >
      {/* Radial spotlight, the same treatment as the hero orb. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,var(--lime-glow)_0%,transparent_62%)]"
      />

      <div className="relative flex items-center gap-2">
        <span aria-hidden className="size-1.5 rounded-full bg-[var(--lime)]" />
        <span className="lux-mono text-[10px] tracking-[0.18em] text-[var(--muted)] uppercase">
          Realtime 3D studio
        </span>
      </div>

      {/* The canvas is flex-sized and the camera is fitted to the object's
          largest bounding sphere, so the morph never touches the edges. */}
      <div className="relative min-h-0 flex-1" data-testid="auth-stage-canvas">
        <div className="absolute inset-0">
          <MorphStage onState={handleState} fallback={<StagePoster />} />
        </div>
      </div>

      {/* The landing line, in the same serif as the hero. */}
      <h2 className="auth-stage-headline lux-display text-[var(--ivory)]">
        {AUTH_STATES.map((line, index) => {
          const active = allLit || index === phase;
          return (
            <span key={line} className="block overflow-hidden">
              <motion.span
                className="block"
                initial={{ y: "110%", opacity: 0 }}
                animate={{ y: "0%", opacity: 1 }}
                // `initial` must not branch on the reduced-motion preference: the
                // server cannot resolve it, so a branch would hydrate with a
                // different style and React would drop this subtree. See D-050.
                transition={{
                  duration: reduced ? 0 : 0.85,
                  ease: EASE,
                  delay: reduced ? 0 : 0.15 + index * 0.09,
                }}
              >
                <span
                  data-auth-line
                  data-active={active ? "true" : "false"}
                  className={cn(
                    "block transition-[color,opacity] duration-500 ease-out",
                    active
                      ? index === AUTH_STATES.length - 1
                        ? "text-[var(--lime)]"
                        : "text-[var(--ivory)]"
                      : "text-[var(--muted)] opacity-40",
                  )}
                >
                  {line}
                </span>
              </motion.span>
            </span>
          );
        })}
      </h2>
    </div>
  );
}
