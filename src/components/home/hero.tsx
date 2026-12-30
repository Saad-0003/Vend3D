"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { CategoryStrip } from "@/components/home/category-strip";
import { ShirtLoader } from "@/components/home/shirt-loader";
import { EASE } from "@/components/home/motion";

// three.js lives in its own chunk (AGENTS §6.5): loaded client-side only, over
// the poster PNG, which stays server-rendered so the LCP image never waits.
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
    <section className="relative flex flex-col justify-center pt-6 sm:pt-9 lg:min-h-[min(85svh,850px)] [@media(max-height:620px)]:pt-3">
      <div className="mx-auto grid w-full max-w-[1280px] items-center gap-3 px-4 pb-6 sm:gap-6 sm:px-6 md:grid-cols-2 md:px-10 lg:gap-12 lg:pb-10">
        <div className="flex flex-col items-start gap-3 sm:gap-5 lg:gap-6">
          <motion.h1
            initial={{ opacity: 0.85, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced ? 0 : 0.45, ease: EASE }}
            className="lux-display text-[clamp(2.625rem,12vw,3.5rem)] leading-[0.98] text-[var(--ivory)] md:text-[clamp(3rem,6.6vw,5.75rem)]"
          >
            {headlineLines[0]} <span className="block text-[var(--lime)]">{headlineLines[1]}</span>
          </motion.h1>
          <p className="max-w-[36ch] text-sm leading-relaxed text-[var(--muted)] sm:text-base lg:text-lg">
            Pick a color, add your artwork and preview your heavyweight tee in 3D.
          </p>
          <div className="flex flex-wrap items-center gap-3 text-sm lg:text-base">
            <Link
              href={`/products/heavyweight-boxy-tee?color=${selected.key}`}
              className="group bg-signal text-on-signal inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-medium transition-colors hover:bg-white sm:px-6"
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
        <div className="flex justify-center">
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
            className="focus-visible:outline-signal relative aspect-square w-full max-w-[min(82vw,37svh)] cursor-pointer rounded-2xl focus-visible:outline-2 md:max-w-[min(480px,55svh)] [@media(max-height:620px)_and_(max-width:767px)]:max-w-[32svh]"
          >
            <Image
              src={`/images/shirt-${modelReady && !modelFailed ? "signal" : selected.key}.webp`}
              alt="Heavyweight boxy tee rendered in the 3D studio"
              fill
              priority
              sizes="(max-width: 1024px) 70vw, 480px"
              className={`object-contain drop-shadow-[0_40px_50px_rgba(0,0,0,0.5)] transition-opacity duration-300 ${
                modelReady && !modelFailed ? "opacity-0" : "opacity-100"
              }`}
            />
            <ShirtLoader visible={!modelReady && !modelFailed} />
            {!modelFailed && (
              <HeroModel
                onLoaded={() => setModelReady(true)}
                onFailed={() => setModelFailed(true)}
                color={selected.color}
              />
            )}
          </div>
          <span className="sr-only" role="status">
            {selected.name} selected
          </span>
        </div>
      </div>
      <CategoryStrip />
    </section>
  );
}
