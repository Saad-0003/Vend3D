"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Search, SlidersHorizontal, X } from "lucide-react";

import { PageShell } from "@/components/ui/page-shell";
import { ProductCard } from "@/components/ui/product-card";
import { SectionSkeletons } from "@/components/ui/section-skeletons";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterPanel } from "@/components/shop/filter-panel";
import { SearchDialog } from "@/components/shop/search-dialog";
import { CATEGORIES, SORTS, type Category, type Sort } from "@/lib/catalog";
import {
  applyCatalogQuery,
  parseCatalogQuery,
  serializeCatalogQuery,
  type CatalogQuery,
} from "@/lib/catalog-query";
import { cn } from "@/lib/utils";
import { formatCents } from "@/lib/format";
import { useLiveCatalog } from "@/stores/catalog-store";

/** EASE from `components/home/motion.ts` — the system's single curve. */
const EASE = [0.22, 1, 0.36, 1] as const;

const SORT_LABELS: Record<Sort, string> = {
  featured: "Featured",
  "price-asc": "Price: low to high",
  "price-desc": "Price: high to low",
  newest: "Newest",
};

/** SSR-safe media query — `false` on the first paint, then hydrated. */
function useMediaQuery(q: string) {
  const [matches, setMatches] = React.useState(false);
  React.useEffect(() => {
    const m = window.matchMedia(q);
    setMatches(m.matches);
    const on = () => setMatches(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, [q]);
  return matches;
}

/** One removable chip per active constraint, with the patch that clears it. */
type Chip = { key: string; label: string; clear: Partial<CatalogQuery> };

/**
 * `/shop` — the full archive. Same header, toolbar, card and closing band language
 * as the landing page; the only new controls are the URL-backed filter chips.
 * All filter/sort state lives in the query string so every view is shareable.
 */
export function ShopScreen() {
  const reduced = useReducedMotion();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const { products: all, hydrated } = useLiveCatalog();
  const filtersButtonRef = React.useRef<HTMLButtonElement>(null);
  const categoryRef = React.useRef<HTMLButtonElement>(null);
  const sortRef = React.useRef<HTMLButtonElement>(null);
  const pendingFocus = React.useRef<HTMLButtonElement | null>(null);

  // WebKit can drop focus when a URL update removes the selected option.
  React.useEffect(() => {
    const trigger = pendingFocus.current;
    pendingFocus.current = null;
    if (trigger && document.activeElement === document.body) {
      trigger.focus({ preventScroll: true });
    }
  }, [searchParams]);

  // ⌘K / Ctrl-K opens search from anywhere on the screen.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const priceBounds = React.useMemo(
    () => ({
      min: all.reduce((min, p) => Math.min(min, p.priceCents), Infinity),
      max: all.reduce((max, p) => Math.max(max, p.priceCents), 0),
    }),
    [all],
  );

  const query = React.useMemo<CatalogQuery>(
    () => parseCatalogQuery(new URLSearchParams(searchParams.toString())),
    [searchParams],
  );

  const update = React.useCallback(
    (patch: Partial<CatalogQuery>) => {
      const next = { ...query, ...patch };
      const qs = serializeCatalogQuery(next);
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, query, router],
  );

  const visible = React.useMemo(() => applyCatalogQuery(all, query), [all, query]);

  const chips = React.useMemo<Chip[]>(() => {
    const out: Chip[] = [];
    if (query.colors?.length) {
      out.push({ key: "colors", label: query.colors.join(" · "), clear: { colors: [] } });
    }
    if (query.materials?.length) {
      out.push({ key: "materials", label: query.materials.join(" · "), clear: { materials: [] } });
    }
    if (typeof query.minPrice === "number" || typeof query.maxPrice === "number") {
      out.push({
        key: "price",
        label: `${formatCents(query.minPrice ?? priceBounds.min)} – ${formatCents(
          query.maxPrice ?? priceBounds.max,
        )}`,
        clear: { minPrice: undefined, maxPrice: undefined },
      });
    }
    if (query.query?.trim()) {
      out.push({ key: "q", label: `“${query.query.trim()}”`, clear: { query: "" } });
    }
    return out;
  }, [query, priceBounds]);

  const clearFilters = () =>
    update({
      category: "All",
      colors: [],
      materials: [],
      minPrice: undefined,
      maxPrice: undefined,
      query: "",
    });

  const filterButton = (
    <Button
      variant="ghost"
      ref={filtersButtonRef}
      onClick={isDesktop ? undefined : () => setFiltersOpen(true)}
      aria-expanded={filtersOpen}
      aria-label="Filters"
      aria-controls="shop-filters"
      className={cn(
        "relative min-w-11 shrink-0 gap-1.5 rounded-xl border px-2 text-[13px] sm:px-4",
        chips.length ? "border-signal text-signal" : "border-[var(--control-border)]",
      )}
    >
      <SlidersHorizontal className="size-4" strokeWidth={1.5} aria-hidden />
      <span className="max-[440px]:sr-only">Filters</span>
      {chips.length ? <span className="lux-tabular max-[440px]:absolute max-[440px]:-top-1 max-[440px]:-right-1 max-[440px]:size-5 max-[440px]:rounded-full max-[440px]:bg-signal max-[440px]:text-on-signal">{chips.length}</span> : null}
    </Button>
  );

  return (
    <div className="lux flex flex-col bg-[var(--ink)] text-[var(--ivory)]">
      <PageShell aria-label="Shop" className="shop-catalog pt-5 md:pt-7 lg:pt-10">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="lux-h2 lux-display">Shop products.</h1>
          <Button
            variant="ghost"
            onClick={() => setSearchOpen(true)}
            id="shop-search-trigger"
            aria-label="Search products"
            aria-keyshortcuts="Meta+K Control+K"
            aria-haspopup="dialog"
            className="gap-2 rounded-full border-[var(--control-border)] bg-[var(--surface-2)] px-3 text-[13px] text-[var(--ivory)] hover:border-[var(--ivory)] hover:bg-[var(--surface-3)] sm:w-56 sm:justify-start sm:gap-3 sm:px-5 sm:text-sm dark:hover:bg-[var(--surface-3)]"
          >
            <Search className="size-4 sm:size-[18px]" strokeWidth={1.75} aria-hidden />
            <span>Search<span className="hidden sm:inline"> products</span></span>
          </Button>
        </header>
        <p className="mt-1 text-[13px] text-[var(--muted)] sm:text-sm" role="status">
          {hydrated
            ? `${visible.length} ${visible.length === 1 ? "product" : "products"} · Pick a color to open Studio.`
            : "Loading products…"}
        </p>

        <div className="shop-toolbar mt-4 flex flex-wrap items-center justify-between gap-3 md:mt-6">
          <Tabs
            value={query.category}
            onValueChange={(v) => update({ category: v as Category })}
            className="hidden max-w-full min-w-0 lg:flex"
          >
            <TabsList
              aria-label="Product category"
              className="min-h-11 max-w-full flex-wrap gap-1 bg-transparent p-0 group-data-horizontal/tabs:h-auto"
            >
              {CATEGORIES.map((c) => (
                <TabsTrigger
                  key={c}
                  value={c}
                  className="min-h-11 rounded-xl px-3 text-[13px] text-[var(--muted)] after:hidden data-active:bg-[var(--surface-3)] data-active:text-[var(--ivory)] lg:px-4"
                >
                  {c}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <div className="flex w-full items-center gap-2 sm:gap-3 lg:w-auto">
            <Select
              value={query.category}
              onValueChange={(category) => {
                pendingFocus.current = categoryRef.current;
                update({ category: category as Category });
              }}
            >
              <SelectTrigger
                ref={categoryRef}
                aria-label="Product category"
                className="min-w-0 flex-1 gap-1 rounded-xl px-2 text-[13px] sm:px-4 sm:text-sm lg:hidden"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((category) => (
                  <SelectItem key={category} value={category} className="min-h-11">
                    {category === "All" ? "All products" : category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={query.sort ?? "featured"}
              onValueChange={(sort) => {
                pendingFocus.current = sortRef.current;
                update({ sort: sort as Sort });
              }}
            >
              <SelectTrigger
                ref={sortRef}
                aria-label="Sort products"
                className="min-w-0 flex-1 gap-1 rounded-xl px-2 text-[13px] sm:px-4 sm:text-sm lg:flex-none"
              >
                <SelectValue>
                  <span className="md:hidden">
                    {query.sort === "price-asc"
                      ? "Price ↑"
                      : query.sort === "price-desc"
                        ? "Price ↓"
                        : SORT_LABELS[query.sort ?? "featured"]}
                  </span>
                  <span className="hidden md:inline">{SORT_LABELS[query.sort ?? "featured"]}</span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {SORTS.map((s) => (
                  <SelectItem key={s} value={s} className="max-lg:min-h-11">
                    {SORT_LABELS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {isDesktop ? (
              <Popover open={filtersOpen} onOpenChange={setFiltersOpen}>
                <PopoverTrigger asChild>{filterButton}</PopoverTrigger>
                <PopoverContent
                  id="shop-filters"
                  align="end"
                  className="lux max-h-[var(--radix-popover-content-available-height)] w-[22rem] overflow-y-auto overscroll-contain p-5"
                  aria-label="Filters"
                >
                  <FilterPanel query={query} onChange={update} idPrefix="pop" />
                </PopoverContent>
              </Popover>
            ) : (
              filterButton
            )}
          </div>
        </div>

        {/* Active filters — removable, animated in and out. */}
        <AnimatePresence initial={false}>
          {chips.length ? (
            <motion.div
              layout
              initial={false}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="mt-4 flex flex-wrap items-center gap-2"
              aria-label="Active filters"
            >
              <AnimatePresence initial={false} mode="popLayout">
                {chips.map((chip) => (
                  <motion.span
                    key={chip.key}
                    layout
                    initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6, filter: "blur(4px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.2 } }}
                    transition={{ duration: 0.3, ease: EASE }}
                    className="inline-flex max-w-full items-center gap-1 rounded-xl border border-[var(--hairline)] bg-[var(--surface-2)] pr-0.5 pl-3 text-[12px] text-[var(--ivory)]"
                  >
                    <span className="[overflow-wrap:anywhere]">{chip.label}</span>
                    <button
                      type="button"
                      onClick={() => update(chip.clear)}
                      aria-label={`Remove filter ${chip.label}`}
                      className="flex size-11 shrink-0 items-center justify-center rounded-full text-[var(--muted)] transition-colors duration-300 hover:bg-[var(--glass)] hover:text-[var(--ivory)]"
                    >
                      <X className="size-3.5" strokeWidth={1.5} aria-hidden />
                    </button>
                  </motion.span>
                ))}
              </AnimatePresence>
              <Button
                variant="ghost"
                onClick={clearFilters}
                className="h-8 rounded-full px-3 text-[12px] text-[var(--muted)] hover:text-[var(--ivory)]"
              >
                Clear all
              </Button>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* States. */}
        {!hydrated ? (
          <div className="mt-5">
            <SectionSkeletons variant="product-grid" />
          </div>
        ) : visible.length === 0 ? (
          <div className="mt-8">
            <EmptyState
              eyebrow="No matches"
              title="Nothing matches."
              body="Try another search or clear your filters."
              action={
                <Button
                  variant="secondary"
                  onClick={clearFilters}
                  className="h-11 rounded-full px-6 text-[13px]"
                >
                  Clear filters
                </Button>
              }
            />
          </div>
        ) : (
          <motion.ul layout className="product-grid mt-5" aria-label="Archive">
            <AnimatePresence mode="popLayout">
              {visible.map((product, i) => (
                <ProductCard
                  key={product.id}
                  index={i}
                  textOnlyAction
                  product={{
                    id: product.id,
                    name: product.name,
                    price: formatCents(product.priceCents),
                    image: product.image,
                    rating: product.rating,
                    colorways: product.colorways,
                  }}
                  href={`/products/${product.id}`}
                />
              ))}
            </AnimatePresence>
          </motion.ul>
        )}

        <aside className="border-border mt-9 flex flex-wrap items-center justify-between gap-3 border-t pt-6 md:mt-12">
          <h2 className="lux-display text-2xl sm:text-3xl">Returning to a design?</h2>
          <Button asChild variant="ghost" className="text-signal rounded-xl px-2">
            <Link href="/studio">
              Open Studio <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Button>
        </aside>
      </PageShell>

      {!isDesktop && (
        <Dialog open={filtersOpen} onOpenChange={setFiltersOpen}>
          <DialogContent
            id="shop-filters"
            onCloseAutoFocus={(event) => {
              // No DialogTrigger exists to restore focus to — return it to the
              // visible Filters button, matching the desktop popover.
              event.preventDefault();
              filtersButtonRef.current?.focus();
            }}
            className="lux gap-5 p-5 max-sm:top-auto max-sm:bottom-0 max-sm:max-w-none max-sm:translate-y-0 max-sm:rounded-b-none max-sm:pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:max-w-md sm:p-6"
          >
            <DialogTitle className="text-lg">Filters</DialogTitle>
            <FilterPanel query={query} onChange={update} idPrefix="sheet" />
            <Button
              onClick={() => setFiltersOpen(false)}
              className="bg-signal text-on-signal hover:bg-signal/90 min-h-12 w-full rounded-full text-[15px]"
            >
              Show {visible.length} {visible.length === 1 ? "product" : "products"}
            </Button>
          </DialogContent>
        </Dialog>
      )}

      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} products={all} />
    </div>
  );
}
