"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, RotateCw } from "lucide-react";
import { CategoryStrip } from "@/components/home/category-strip";
import { ShirtLoader } from "@/components/home/shirt-loader";
import { EASE } from "@/components/home/motion";
import { scrollToSection } from "@/lib/scroll";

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
];

export function Hero() {
  const reduced = useReducedMotion();
  const [active, setActive] = useState(0);
  const [modelReady, setModelReady] = useState(false);
  const [modelFailed, setModelFailed] = useState(false);

  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (modelReady || modelFailed) return;
    const timeout = window.setTimeout(() => setModelFailed(true), 20_000);
    return () => window.clearTimeout(timeout);
  }, [modelReady, modelFailed]);

  return (
    <section className="relative flex flex-col justify-center pt-8 lg:min-h-[min(85svh,880px)]">
      <div className="mx-auto grid w-full max-w-[1280px] items-center gap-6 px-5 pb-8 sm:px-8 md:grid-cols-2 lg:gap-12 lg:pb-16">
        <div className="flex flex-col items-start gap-5 lg:gap-7">
          <motion.h1
            initial={{ opacity: 0.85, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced ? 0 : 0.45, ease: EASE }}
            className="lux-display text-[clamp(3.25rem,7vw,6rem)] leading-[0.98] text-[var(--ivory)]"
          >
            {headlineLines[0]} <span className="block text-[var(--lime)]">{headlineLines[1]}</span>
          </motion.h1>
          <p className="max-w-[38ch] text-base leading-relaxed text-[var(--muted)] lg:text-lg">
            Pick a product, add your artwork and preview it in 3D. Start with a single piece.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link href={`/products/heavyweight-boxy-tee?color=${swatches[active]?.key ?? "signal"}`} className="group inline-flex h-12 items-center gap-3 rounded-full bg-signal px-6 font-medium text-on-signal transition-colors hover:bg-white">
              Start designing
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
            </Link>
            <button type="button" onClick={() => scrollToSection("shop")} className="h-12 rounded-full px-5 font-medium hover:bg-white/10">
              Shop
            </button>
          </div>
        </div>
        <div className="relative flex flex-col items-center gap-3">
          <div className="relative aspect-square w-full max-w-[min(70vw,34svh)] md:max-w-[480px]">
            <Image
              src="/products/heavyweight-boxy-tee.png"
              alt="Heavyweight boxy tee rendered in the 3D studio"
              fill
              priority
              sizes="(max-width: 1024px) 70vw, 480px"
              className={`object-contain drop-shadow-[0_40px_50px_rgba(0,0,0,0.5)] transition-opacity duration-300 ${
                modelReady ? "opacity-0" : "opacity-100"
              }`}
            />
            <ShirtLoader visible={!modelReady && !modelFailed} />
            {!modelFailed && <HeroModel
              turn={turn}
              onLoaded={() => setModelReady(true)}
              onFailed={() => setModelFailed(true)}
              color={swatches[active]?.color ?? "#c6f135"}
              onCycleColor={() => setActive((i) => (i + 1) % swatches.length)}
            />}
            {/* Attribution for the baked CC BY model (public/models/CREDITS.md). */}
          </div>
          {modelReady && !modelFailed ? (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setTurn((v) => v + 1)}
                className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm hover:bg-white/10"
              >
                <RotateCw className="size-4" aria-hidden /> Rotate
              </button>
              {swatches.map((swatch, i) => (
                <button key={swatch.name} type="button" aria-label={swatch.name} aria-pressed={active === i}
                  onClick={() => setActive(i)}
                  className="grid size-11 place-items-center rounded-full border border-transparent transition-colors aria-pressed:border-signal">
                  <span className="size-6 rounded-full ring-1 ring-white/30" style={{ backgroundColor: swatch.color }} />
                </button>
              ))}
            </div>
          ) : null}
          <p role="status" className="text-center text-sm text-[var(--muted)]">
            {modelFailed ? "Product photo · 3D preview unavailable" : modelReady ? `${swatches[active]?.name} · Drag to rotate or tap to recolor` : "Loading 3D preview…"}
          </p>
          <small className="text-xs text-[var(--faint)]">T-shirt model · Poly by Google · CC BY 3.0</small>
        </div>
      </div>
      <CategoryStrip />
    </section>
  );
}
