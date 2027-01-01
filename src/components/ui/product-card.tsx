"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { productPreviewSrc } from "@/lib/catalog";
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
  void fetch(path)
    .then((response) => {
      if (!response.ok) prefetchedModels.delete(path);
    })
    .catch(() => prefetchedModels.delete(path));
}

export type ProductCardProduct = {
  id: string;
  name: string;
  /** Pre-formatted display price — never compute money in the client (AGENTS §6.1). */
  price: string;
  image: string;
  rating: number;
  colorways: { name: string; hex: string }[];
  /** Optional variant images keyed by color slug. */
  variants?: Record<string, string>;
};

/** `?color=` value for a colourway: lowercased, hyphenated. */
function colorSlug(name: string) {
  return name.toLowerCase().replace(/\s+/g, "-");
}

export function ProductCard({
  product,
  index = 0,
  textOnlyAction = false,
  href,
  className,
}: {
  product: ProductCardProduct;
  index?: number;
  textOnlyAction?: boolean;
  /** Defaults to `/products/{id}`. */
  href?: string;
  className?: string;
}) {
  const reduced = !!useReducedMotion();
  const [active, setActive] = useState<number | null>(null);
  const base = href ?? `/products/${product.id}`;
  const swatch = active === null ? undefined : product.colorways[active];
  const media = (swatch && product.variants?.[colorSlug(swatch.name)]) ?? product.image;

  return (
    <motion.li
      layout={!reduced}
      initial={{ opacity: 0.85, y: 6 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-15% 0px -15% 0px" }}
      transition={{
        duration: reduced ? 0 : 0.22,
        ease: EASE,
        delay: reduced ? 0 : (index % 4) * 0.04,
      }}
      exit={{ opacity: 0, scale: reduced ? 1 : 0.97, transition: { duration: reduced ? 0 : 0.25 } }}
      className={cn("group/card relative flex min-w-0 flex-col", className)}
    >
      <Link
        href={base}
        className="flex flex-1 flex-col gap-2 rounded-[var(--card-radius)] focus-visible:outline-offset-4 sm:gap-3"
        aria-label={product.name}
        onFocus={() => prefetchModel(product.id)}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") prefetchModel(product.id);
        }}
      >
        <div className="product-photo relative overflow-hidden rounded-[var(--card-radius)] bg-[var(--surface-2)]">
          <Image
            src={productPreviewSrc(media)}
            alt={media === product.image ? product.name : `${product.name} in ${swatch?.name}`}
            fill
            sizes="(max-width: 719px) 50vw, (max-width: 1023px) and (orientation: portrait) 50vw, (max-width: 1280px) 25vw, 285px"
            className="object-cover transition-transform duration-300 ease-out motion-safe:group-hover/card:scale-[1.035]"
          />
          <span className={cn(
            "group-hover/card:bg-signal group-hover/card:text-on-signal absolute right-2 bottom-2 inline-flex items-center gap-1.5 rounded-full bg-black/80 p-2 text-xs text-white transition-colors lg:px-3",
            textOnlyAction && "max-lg:hidden",
          )}>
            <span className={textOnlyAction ? undefined : "hidden lg:inline"}>Customize</span>
            {!textOnlyAction && <ArrowUpRight className="size-4" aria-hidden />}
          </span>
        </div>
        <span className="text-[13px] leading-snug font-medium tracking-tight [overflow-wrap:anywhere] min-[400px]:text-sm md:text-base">
          {product.name}
        </span>
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-x-1 pt-1">
        <span className="lux-tabular text-[13px] text-[var(--muted)] lg:text-sm">
          {product.price}
        </span>
        <ul aria-label={`${product.name} colorways`} className="-ml-1 flex flex-wrap">
          {product.colorways.map((c, i) => (
            <li key={c.name}>
              <Link
                href={`${base}?color=${colorSlug(c.name)}`}
                aria-label={`${product.name} — ${c.name}`}
                title={`Open in Studio with ${c.name}`}
                onPointerEnter={() => setActive(i)}
                onPointerLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                className="grid h-9 w-7 place-items-center rounded-full min-[360px]:w-8 sm:size-11 lg:size-9"
              >
                <span
                  className={cn(
                    "size-3.5 rounded-full ring-1 ring-white/40 min-[360px]:size-4",
                    active === i && "ring-signal ring-offset-2 ring-offset-[var(--ink)]",
                  )}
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
