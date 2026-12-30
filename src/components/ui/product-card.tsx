"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { canWarmModels } from "@/lib/studio/model-preload";
import { getProductConfig } from "@/lib/products/config";

/** EASE from `components/home/motion.ts`. */
const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Warm the HTTP cache for the product's GLB on hover/focus, so the studio's
 * first render has the bytes without a navigation stall. Deliberately a plain
 * `fetch` instead of drei's `useGLTF.preload`: that would pull three.js into
 * the shared storefront bundle (AGENTS §6.5) for a browser cache entry.
 */
const prefetchedModels = new Set<string>();

function prefetchModel(productId: string) {
  const path = getProductConfig(productId)?.model.glb;
  if (!path || !canWarmModels() || prefetchedModels.has(path)) return;
  prefetchedModels.add(path);
  void fetch(path).then((response) => {
    if (!response.ok) prefetchedModels.delete(path);
  }).catch(() => prefetchedModels.delete(path));
}

export type ProductCardProduct = {
  id: string;
  name: string;
  /** Pre-formatted display price — never compute money in the client (AGENTS §6.1). */
  price: string;
  image: string;
  rating: number;
  colorways: { name: string; hex: string }[];
  /**
   * Optional per-colourway image overrides, keyed by the lowercased colourway
   * name. Absent (or a missing key) falls back to `image` — every card in the
   * Phase 1 catalog has none yet, so hovering a swatch only re-tints the card.
   */
  variants?: Record<string, string>;
};

/** `?color=` value for a colourway: lowercased, hyphenated. */
function colorSlug(name: string) {
  return name.toLowerCase().replace(/\s+/g, "-");
}

/**
 * The landing page's product card, lifted verbatim out of
 * `components/home/collection.tsx` so every screen renders one identical card
 * (rule 3: never build a second card). Blur reveal, hover wash, colourway dots
 * and the sliding "Customize" bar are unchanged.
 */
export function ProductCard({
  product,
  index = 0,
  href,
  className,
}: {
  product: ProductCardProduct;
  index?: number;
  /** Defaults to `/products/{id}`. */
  href?: string;
  className?: string;
}) {
  // Hovering a swatch re-tints the card wash and swaps the media when the
  // catalog ships a per-colourway variant. Pointer-out falls back to the first
  // (default) colourway, matching the landing page's original behaviour.
  const reduced = !!useReducedMotion();
  const [active, setActive] = useState(0);
  const base = href ?? `/products/${product.id}`;
  const swatch = product.colorways[active];
  const media = (swatch && product.variants?.[colorSlug(swatch.name)]) ?? product.image;

  return (
    <motion.li
      layout={!reduced}
      initial={reduced ? false : { opacity: 0.85, y: 6 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-15% 0px -15% 0px" }}
      transition={{ duration: reduced ? 0 : 0.22, ease: EASE, delay: reduced ? 0 : (index % 4) * 0.04 }}
      exit={{ opacity: 0, scale: reduced ? 1 : 0.97, transition: { duration: reduced ? 0 : 0.25 } }}
      className={cn(
        // `flex flex-col` + `flex-1` on the meta block keeps every card the same
        // height regardless of how far the product name wraps, so no card can
        // sit higher than its row neighbours on hover.
        "group/card relative flex flex-col overflow-hidden rounded-[var(--card-radius)] border border-[var(--hairline)] bg-[var(--surface-1)] [box-shadow:var(--inner-highlight)] transition-colors duration-500 hover:border-[var(--hairline-strong)]",
        className,
      )}
    >
      <Link
        href={active && swatch ? `${base}?color=${colorSlug(swatch.name)}` : base}
        className="block focus-visible:outline-offset-[-4px]"
        aria-label={product.name}
        onFocus={() => prefetchModel(product.id)}
        onPointerEnter={(event) => { if (event.pointerType === "mouse") prefetchModel(product.id); }}
      >
        <div className="relative aspect-[1.8] sm:aspect-[4/5] w-full overflow-hidden bg-[var(--surface-2)]">
          <div
            aria-hidden
            className="absolute inset-0 opacity-0 transition-opacity duration-500 group-hover/card:opacity-100"
            style={{
              background: `radial-gradient(120% 80% at 50% 120%, ${swatch?.hex ?? "#c6f135"}33, transparent 70%)`,
            }}
          />
          <Image
            src={media}
            alt={media === product.image ? product.name : `${product.name} in ${swatch?.name}`}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="object-cover transition-transform duration-300 ease-out motion-safe:group-hover/card:scale-[1.025]"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover/card:opacity-100"
          />
          <span className="absolute bottom-3 right-3 inline-flex items-center gap-2 rounded-full bg-black/85 px-4 py-2 text-sm text-white transition-colors group-hover/card:bg-signal group-hover/card:text-on-signal">
            Customize <ArrowUpRight className="size-4" aria-hidden />
          </span>
        </div>
      </Link>
      <div className="flex flex-1 flex-col gap-2 px-4 py-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="lux-display text-2xl break-words [overflow-wrap:anywhere]">{product.name}</span>
          <span className="lux-tabular text-base font-medium text-[var(--ivory)]">{product.price}</span>
        </div>
        <ul aria-label={`${product.name} colorways`} className="mt-auto flex flex-wrap items-center">
          {product.colorways.map((c, i) => (
            <li key={c.name}>
              <Link
                href={`${base}?color=${colorSlug(c.name)}`}
                aria-label={`${product.name} — ${c.name}`}
                title={c.name}
                onPointerEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                className="grid size-11 place-items-center rounded-full"
              >
                <span
                  className={cn("size-5 rounded-full ring-1 ring-white/40", active === i && "ring-signal ring-offset-4 ring-offset-[var(--surface-1)]")}
                  style={{ backgroundColor: c.hex }}
                />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </motion.li>
  );
}
