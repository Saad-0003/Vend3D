"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { ShirtLoader } from "@/components/home/shirt-loader";
import { EASE } from "@/components/home/motion";
import styles from "./hero.module.css";

// three.js lives in its own chunk (AGENTS §6.5): loaded client-side only, over
// the poster, which stays server-rendered so the LCP image never waits.
const HeroModel = dynamic(() => import("@/components/home/hero-model").then((m) => m.HeroModel), {
  ssr: false,
});

const headlineLines = ["See it. Shape it.", "Own it."];

const swatches = [
  { name: "Signal Lime", color: "#c6f135", key: "signal" },
  { name: "Ivory", color: "#f2f0eb", key: "ivory" },
  { name: "Onyx", color: "#1b1b1d", key: "onyx" },
] as const;

export function Hero() {
  const reduced = useReducedMotion();
  const [active, setActive] = useState(0);
  const [modelReady, setModelReady] = useState(false);
  const [modelFailed, setModelFailed] = useState(false);

  const pointer = useRef({ x: 0, y: 0, dragged: false });
  const cycleColor = () => setActive((i) => (i + 1) % swatches.length);
  const selected = swatches[active] ?? swatches[0];
  useEffect(() => {
    if (modelReady || modelFailed) return;
    const timeout = window.setTimeout(() => setModelFailed(true), 20_000);
    return () => window.clearTimeout(timeout);
  }, [modelReady, modelFailed]);

  return (
    <section className={styles.hero}>
      <div className={styles.layout}>
        <div className={styles.copy}>
          <motion.h1
            initial={{ opacity: 0.85, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced ? 0 : 0.45, ease: EASE }}
            className="lux-display leading-[0.98] text-[var(--ivory)]"
          >
            {headlineLines[0]} <span className="block text-[var(--lime)]">{headlineLines[1]}</span>
          </motion.h1>
          <p className="max-w-[36ch] text-[15px] leading-relaxed max-lg:text-balance text-[var(--muted)] sm:text-base lg:text-lg">
            Pick a color, add your artwork and preview your heavyweight tee in 3D.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-sm lg:gap-3 lg:text-base">
            <Link
              href={`/products/heavyweight-boxy-tee?color=${selected.key}`}
              className="group bg-signal text-on-signal inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-medium transition-colors hover:bg-white min-[375px]:px-5 sm:px-6"
            >
              Start designing
              <ArrowRight
                className="size-4 transition-transform group-hover:translate-x-1"
                aria-hidden
              />
            </Link>
            <Link
              href="/shop"
              aria-label="Browse all products"
              className="hover:decoration-signal inline-flex min-h-11 items-center px-1 font-medium underline decoration-white/30 underline-offset-4"
            >
              <span className="lg:hidden">Shop all</span>
              <span className="hidden lg:inline">Browse all products</span>
            </Link>
          </div>
        </div>
        <div className={styles.preview}>
          <div
            role="button"
            tabIndex={0}
            aria-label="Change shirt color"
            onPointerDown={(event) => {
              pointer.current = { x: event.clientX, y: event.clientY, dragged: false };
            }}
            onPointerMove={(event) => {
              if (!event.buttons) return;
              const start = pointer.current;
              if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6)
                start.dragged = true;
            }}
            onClick={(event) => {
              if (!event.detail || !pointer.current.dragged) cycleColor();
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                if (!event.repeat) cycleColor();
              }
            }}
            className="focus-visible:outline-signal absolute inset-0 cursor-pointer select-none rounded-2xl focus-visible:outline-2"
          >
            <Image
              src={`/images/shirt-${modelReady && !modelFailed ? "signal" : selected.key}.webp?v=2`}
              alt="Heavyweight boxy tee rendered in the 3D studio"
              fill
              priority
              sizes="(max-width: 560px) 92vw, (orientation: portrait) 70vw, (max-width: 1200px) 46vw, 550px"
              className={`object-contain drop-shadow-[0_40px_50px_rgba(0,0,0,0.5)] motion-safe:transition-opacity motion-safe:duration-300 ${
                modelReady && !modelFailed ? "opacity-0" : "opacity-100"
              }`}
            />
            {!modelFailed && (
              <HeroModel
                onLoaded={() => setModelReady(true)}
                onFailed={() => setModelFailed(true)}
                color={selected.color}
              />
            )}
          </div>
          <ShirtLoader visible={!modelReady && !modelFailed} />
          <span className="sr-only" role="status">
            {selected.name} selected
          </span>
        </div>
      </div>
    </section>
  );
}
