"use client";

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Search } from "lucide-react";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { formatCents } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Product } from "@/lib/catalog";

/** EASE from `components/home/motion.ts`. */
const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Live product search (⌘K / Ctrl-K). Built on the existing `Dialog` primitive —
 * no `cmdk` dependency, so the bundle stays where it is (AGENTS §Scope).
 * Roving focus with ArrowUp/ArrowDown, Enter opens, Escape closes via Radix.
 */
export function SearchDialog({
  open,
  onOpenChange,
  products,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: Product[];
}) {
  const [term, setTerm] = React.useState("");
  const [cursor, setCursor] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const results = React.useMemo(() => {
    const needle = term.trim().toLowerCase();
    if (!needle) return products;
    return products.filter((p) =>
      `${p.name} ${p.category} ${p.material}`.toLowerCase().includes(needle),
    );
  }, [products, term]);

  React.useEffect(() => setCursor(0), [term]);

  React.useEffect(() => {
    if (open) document.getElementById(`shop-search-${results[cursor]?.id}`)?.scrollIntoView({ block: "nearest" });
  }, [open, cursor, results]);

  // Radix focuses the content node, not our input — move focus ourselves.
  React.useEffect(() => {
    if (open) {
      setTerm("");
      const id = requestAnimationFrame(() => inputRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          document.getElementById("shop-search-trigger")?.focus();
        }}
        className="lux top-4 sm:top-[min(10dvh,6rem)] max-w-[calc(100%-2rem)] -translate-y-0 gap-0 overflow-y-auto rounded-[var(--card-radius)] border-[var(--hairline)] bg-[var(--surface-1)] p-0 ring-0 [box-shadow:var(--soft-shadow)] sm:max-w-lg"
        aria-label="Search products"
      >
        <DialogTitle className="sr-only">Search products</DialogTitle>

        <div className="flex items-center gap-3 border-b border-[var(--hairline)] py-3.5 pr-12 pl-4 focus-within:border-signal">
          <Search className="size-4 shrink-0 text-[var(--muted)]" strokeWidth={1.5} aria-hidden />
          <input
            ref={inputRef}
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setCursor((c) => (results.length ? (c + 1) % results.length : 0));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setCursor((c) =>
                  results.length ? (c - 1 + results.length) % results.length : 0,
                );
              } else if (e.key === "Enter" && results[cursor]) {
                onOpenChange(false);
                window.location.assign(`/products/${results[cursor].id}`);
              }
            }}
            type="search"
            name="product-search"
            autoComplete="off"
            role="combobox"
            aria-expanded
            aria-controls="shop-search-results"
            aria-activedescendant={results[cursor] ? `shop-search-${results[cursor].id}` : undefined}
            aria-label="Search products"
            placeholder="Search products…"
            className="min-w-0 w-full bg-transparent text-[15px] text-[var(--ivory)] outline-none placeholder:text-[var(--faint)]"
          />
          <kbd className="lux-mono hidden text-[10px] tracking-[0.14em] text-[var(--faint)] sm:block">
            ESC
          </kbd>
        </div>

        <ul
          id="shop-search-results"
          aria-label={`Search results (${results.length}). Use the arrow keys and Enter to open a product.`}
          role="listbox"
          className="max-h-[min(55dvh,22rem)] overflow-y-auto p-2"
        >
          {results.length === 0 ? (
            <li className="px-3 py-8 text-center text-[15px] text-[var(--muted)]">
              Nothing matches “{term}”. Try a product, material or category.
            </li>
          ) : (
            results.map((p, i) => (
              <li key={p.id} id={`shop-search-${p.id}`} role="option" aria-selected={i === cursor}>
                <Link
                  href={`/products/${p.id}`}
                  onClick={() => onOpenChange(false)}
                  onMouseEnter={() => setCursor(i)}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors",
                    i === cursor ? "bg-[var(--surface-2)]" : "bg-transparent",
                  )}
                >
                  <span className="text-sm font-medium text-[var(--ivory)] [overflow-wrap:anywhere]">{p.name}</span>
                  <span className="hidden text-xs text-[var(--faint)] sm:inline">
                    {p.category}
                  </span>
                  <span className="lux-mono lux-tabular ml-auto text-[13px] text-[var(--muted)]">
                    {formatCents(p.priceCents)}
                  </span>
                </Link>
              </li>
            ))
          )}
        </ul>

        <AnimatePresence>
          {term ? null : (
            <motion.div
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15, ease: EASE }}
              className="hidden border-t border-[var(--hairline)] px-4 py-2.5 text-xs sm:block text-[var(--faint)]"
            >
              ↑ ↓ to browse · ↵ to open
            </motion.div>
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  );
}
