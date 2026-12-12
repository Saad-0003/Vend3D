"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProductCard as SharedProductCard, type ProductCardProduct } from "@/components/ui/product-card";
import { Section } from "@/components/home/section";
import { formatCents } from "@/lib/format";
import { useLiveCatalog } from "@/stores/catalog-store";

const tabs = ["All", "Apparel", "Drinkware", "Headwear"] as const;
type Tab = (typeof tabs)[number];

/**
 * The landing card IS the shared components/ui/product-card.tsx — aliased here
 * so the landing page and every other screen can never drift apart
 * (docs/DESIGN.md rule 3: never build a second card).
 */
const ProductCard = SharedProductCard;

/** Hardware Collection — shadcn Tabs filter + re-flowing product grid. */
export function CollectionGrid() {
  const [tab, setTab] = useState<Tab>("All");
  const { products } = useLiveCatalog();
  const filtered = (tab === "All" ? products : products.filter((p) => p.category === tab)).map(
    (product): ProductCardProduct => ({
      id: product.id,
      name: product.name,
      price: formatCents(product.priceCents),
      image: product.image,
      rating: product.rating,
      colorways: product.colorways,
    }),
  );

  return (
    // `scroll-mt` clears the sticky navbar (h-14) + 24px so an in-page jump to
    // #shop never hides the section header behind it.
    <Section id="shop" className="scroll-mt-[80px]">
      <header className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-3">
          <span className="lux-eyebrow text-[var(--lime)]">Hardware collection</span>
          <h2 className="lux-h2 lux-display text-[var(--ivory)]">Blanks engineered to endure.</h2>
        </div>
        <Link
          href="/shop"
          className="group inline-flex items-center gap-1.5 self-start text-[15px] font-medium text-[var(--lime)] md:self-auto"
        >
          <span className="relative">
            Browse full archive
            <span className="absolute -bottom-0.5 left-0 h-px w-0 bg-[var(--lime)] transition-all duration-500 group-hover:w-full" />
          </span>
          <ArrowRight
            className="size-4 transition-transform duration-300 group-hover:translate-x-1"
            strokeWidth={1.5}
          />
        </Link>
      </header>

      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="mt-10 w-full gap-6">
        <TabsList className="h-11 gap-1 rounded-full border border-[var(--hairline)] bg-transparent p-1">
          {tabs.map((t) => (
            <TabsTrigger
              key={t}
              value={t}
              className="relative rounded-full px-4 text-[13px] text-[var(--muted)] data-active:bg-transparent data-active:shadow-none"
            >
              {tab === t && (
                <motion.span
                  layoutId="tab-pill"
                  className="absolute inset-0 rounded-full bg-[var(--surface-2)] ring-1 ring-[var(--hairline-strong)]"
                  transition={{ type: "spring", stiffness: 260, damping: 30 }}
                />
              )}
              <span className={`relative z-10 ${tab === t ? "text-[var(--ivory)]" : ""}`}>{t}</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <motion.ul
        layout
        className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-5 lg:grid-cols-4"
      >
        <AnimatePresence mode="popLayout">
          {filtered.map((product, i) => (
            <ProductCard key={product.id} product={product} index={i} />
          ))}
        </AnimatePresence>
      </motion.ul>
    </Section>
  );
}

