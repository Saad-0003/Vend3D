"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useReducedMotion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

import { useAuthAction } from "@/components/auth/auth-gate";
import type { CanvasHandle } from "@/components/studio/three/product-canvas";
import { useModelSource } from "@/components/studio/three/use-model-source";
import { DetailsPanel } from "@/components/studio/studio-customization";
import { StudioFooter } from "@/components/studio/studio-footer";
import { StudioSidebar } from "@/components/studio/studio-sidebar";
import { StudioStage } from "@/components/studio/studio-stage";
import { UnsavedChangesDialog } from "@/components/studio/unsaved-changes-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ProductCard } from "@/components/ui/product-card";
import { StageWithSidebarSkeleton } from "@/components/ui/route-skeletons";
import { Button } from "@/components/ui/button";
import type { Product } from "@/lib/catalog";
import { formatCents } from "@/lib/format";
import { getProductConfig, type ProductConfig } from "@/lib/products/config";
import {
  applyColorParam,
  defaultConfiguration,
  parseConfiguration,
  type Configuration,
} from "@/lib/products/configuration";
import { getDecalAsset } from "@/lib/products/decal-assets";
import { makeCustomization } from "@/lib/products/customization";
import { isConfigurationDirty } from "@/lib/studio/dirty";
import { getConfiguratorStore, selectTotalCents } from "@/stores/configurator-store";
import { useCartStore } from "@/stores/cart-store";
import { useDesignsStore } from "@/stores/designs-store";
import { useLiveCatalog } from "@/stores/catalog-store";

/** Auto-rotate is opt-in: the toolbar button starts it, orbiting pauses it. */

/**
 * The studio screen. One component for every product: the stage, the sidebar,
 * the customization block and the footer are all derived from `ProductConfig`.
 * Nothing here branches on the slug.
 */
export function StudioScreen({ slug, catalog }: { slug: string; catalog?: Product[] }) {
  const live = useLiveCatalog();
  const product = live.hydrated ? live.configs[slug] : getProductConfig(slug);

  if (!product) {
    return (
      <EmptyState
        className="mt-24"
        eyebrow="Not found"
        title="That product is not in the studio."
        body="The link may be old or the product was removed. Browse the shop for what is available."
        action={
          <Button asChild variant="secondary" className="rounded-full">
            <Link href="/shop">Browse the shop</Link>
          </Button>
        }
      />
    );
  }

  return <StudioProduct product={product} catalog={catalog ?? live.products} />;
}

function StudioProduct({ product, catalog }: { product: ProductConfig; catalog: Product[] }) {
  const router = useRouter();
  const run = useAuthAction();
  const search = useSearchParams();
  const reduced = !!useReducedMotion();
  const store = useMemo(() => getConfiguratorStore(product), [product]);

  const history = store((s) => s.history);
  const quantity = store((s) => s.quantity);
  const hydrated = store((s) => s.hydrated);
  const init = store((s) => s.init);
  const update = store((s) => s.update);
  const setQuantity = store((s) => s.setQuantity);
  const undo = store((s) => s.undo);
  const redo = store((s) => s.redo);
  const reset = store((s) => s.reset);

  const configuration = history.present;
  // GLBs are bundled assets: the source is known at build time, not probed.
  const modelState = useModelSource();
  const source = modelState === "checking" ? null : modelState;
  const [autoRotate, setAutoRotate] = useState(false);
  const [decalUrl, setDecalUrl] = useState<string | null>(null);
  const handle = useRef<CanvasHandle | null>(null);

  /**
   * The design as it was opened: the saved design this URL restores, or the
   * product defaults for a new one. The guard and the "unsaved" wording are
   * measured against this, never against the persisted working copy.
   */
  const [baseline, setBaseline] = useState<Configuration | null>(null);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  /** Set when the leave dialog's "Save design" was chosen; consumed by save. */
  const leaveAfterSave = useRef<string | null>(null);

  const totalCents = selectTotalCents(product, quantity);
  const dirty = isConfigurationDirty(configuration, baseline);

  // Rehydrate from localStorage, then apply `?color=`, in one effect so the
  // stored state is never overwritten by a stale default.
  useEffect(() => {
    store.persist.rehydrate();
    useDesignsStore.persist.rehydrate();
    useCartStore.getState().hydrate();
    // `?design=` restores a saved design, `?line=` restores a cart line. Either
    // must belong to this product; anything else falls back to defaults.
    const designId = search.get("design");
    const lineId = search.get("line");
    const saved = designId
      ? useDesignsStore.getState().designs.find((d) => d.id === designId && d.slug === product.slug)
      : undefined;
    const line = lineId
      ? useCartStore.getState().lines.find((l) => l.id === lineId && l.slug === product.slug)
      : undefined;
    const restored = (saved ?? line)?.configuration;
    init(product, search.get("color"), restored);

    const opened = restored
      ? parseConfiguration(product, restored)
      : defaultConfiguration(product);
    setBaseline(applyColorParam(product, opened, search.get("color")));
  }, [init, product, search, store]);

  useEffect(() => {
    setDecalUrl(getDecalAsset(product.slug, configuration.decal?.name)?.url ?? null);
  }, [product.slug, configuration.decal]);

  // Tab close or reload: the browser owns the wording, we only ask it to prompt.
  useEffect(() => {
    if (!dirty) return;
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  // In-app navigation: Next's <Link> handles clicks in the bubble phase, so a
  // capture listener can hold the navigation and ask first. Modified clicks
  // (new tab/window), downloads and external links stay the browser's business.
  useEffect(() => {
    if (!dirty) return;
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (anchor.closest("[data-auth-modal]")) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      event.preventDefault();
      event.stopPropagation();
      setPendingHref(`${url.pathname}${url.search}${url.hash}`);
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [dirty]);

  // The model is static by default; orbiting pauses a rotation the shopper
  // started with the toolbar button. It never restarts on its own.
  function handleInteract() {
    setAutoRotate(false);
  }

  function handleAddToCart() {
    const customization = makeCustomization(configuration, quantity);
    useCartStore.getState().addLine({
      slug: product.slug,
      name: product.name,
      configuration: customization.configuration,
      thumbnail: handle.current?.capture() ?? "",
      qty: customization.quantity,
      unitCents: product.priceCents,
    });
    // The design now exists in the cart, so a navigation no longer loses work.
    setBaseline(configuration);
    toast("Added to cart", {
      description: `${product.name} × ${quantity}`,
      action: {
        label: "View cart",
        onClick: () => useCartStore.getState().setDrawerOpen(true),
      },
    });
  }

  function handleSaveDesign(name: string) {
    useDesignsStore.getState().saveDesign({
      name,
      slug: product.slug,
      productName: product.name,
      configuration,
      thumbnail: handle.current?.capture() ?? "",
    });
    setBaseline(configuration);
    toast("Saved locally · syncing to your account", {
      description: name,
      action: { label: "View designs", onClick: () => router.push("/designs") },
    });

    // "Save design" in the leave dialog means "save, then keep going".
    const next = leaveAfterSave.current;
    leaveAfterSave.current = null;
    if (next) router.push(next);
  }

  function handleLeave() {
    const next = pendingHref;
    setPendingHref(null);
    if (next) router.push(next);
  }

  function handleSaveThenLeave() {
    leaveAfterSave.current = pendingHref;
    setPendingHref(null);
    // The dialog locks body scroll until it unmounts, so move to the purchase
    // bar on the next frame or the save form would open off-screen.
    requestAnimationFrame(() => {
      document.getElementById("studio-purchase")?.scrollIntoView({ block: "center" });
      setSaveOpen(true);
    });
  }

  function handleSaveOpenChange(open: boolean) {
    setSaveOpen(open);
    // Dismissing the form without saving cancels a pending "save then leave".
    if (!open) leaveAfterSave.current = null;
  }

  if (!hydrated) {
    return (
      <div role="status" aria-label="Loading studio">
        <StageWithSidebarSkeleton className="py-6" />
      </div>
    );
  }

  const suggestions = catalog.filter((p) => p.id !== product.slug).slice(0, 4);

  return (
    <div className="lux flex flex-col gap-4 py-3 lg:gap-6">
      <nav aria-label="Breadcrumb" className="flex items-center justify-between gap-4">
        <ol className="lux-mono flex items-center gap-2 text-[11px] tracking-[0.16em] text-[var(--muted)] uppercase">
          <li>
            <Link href="/shop" className="transition-colors hover:text-[var(--ivory)]">
              Shop
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li aria-current="page" className="line-clamp-2 [overflow-wrap:anywhere] text-[var(--ivory)]">
            {product.name}
          </li>
        </ol>
        <Link
          href="/shop"
          className="lux-mono inline-flex items-center gap-2 text-[11px] tracking-[0.16em] text-[var(--muted)] uppercase transition-colors hover:text-[var(--ivory)]"
        >
          <ArrowLeft className="size-3.5" strokeWidth={1.5} aria-hidden />
          Back
        </Link>
      </nav>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:gap-8">
        <StudioStage
          product={product}
          configuration={configuration}
          source={source}
          decalUrl={decalUrl}
          autoRotate={autoRotate}
          reduced={reduced}
          canUndo={history.past.length > 0}
          canRedo={history.future.length > 0}
          onUndo={undo}
          onRedo={redo}
          onReset={() => reset(product)}
          onToggleRotate={() => setAutoRotate((v) => !v)}
          onInteract={handleInteract}
          handle={handle}
        />

        <div className="contents lg:sticky lg:top-[84px] lg:flex lg:h-[max(450px,calc(100svh-132px))] lg:w-[40%] lg:min-w-[386px] lg:max-w-[480px] lg:flex-col lg:overflow-hidden lg:rounded-[var(--card-radius)] lg:border lg:border-[var(--hairline)] lg:bg-[var(--surface-1)]">
          <StudioSidebar
            product={product}
            configuration={configuration}
            onChange={(next) => update(product, next)}
            decalUrl={decalUrl}
            onDecalChange={() => setDecalUrl(getDecalAsset(product.slug)?.url ?? null)}
            reduced={reduced}
          />
          <StudioFooter
            name={product.name}
            description={product.description}
            quantity={quantity}
            totalCents={totalCents}
            onQuantity={setQuantity}
            onAddToCart={() => run(handleAddToCart)}
            onSaveDesign={(name) => run(() => handleSaveDesign(name))}
            saveOpen={saveOpen}
            onSaveOpenChange={handleSaveOpenChange}
          />
        </div>
      </div>

      <DetailsPanel product={product} reduced={reduced} />

      <UnsavedChangesDialog
        open={pendingHref !== null}
        onOpenChange={(open) => {
          if (!open) setPendingHref(null);
        }}
        onSave={handleSaveThenLeave}
        onLeave={handleLeave}
      />

      {suggestions.length > 0 ? (
        <section aria-labelledby="also-like" className="flex flex-col gap-6">
          <h2 id="also-like" className="lux-eyebrow text-[var(--lime)]">
            You may also like
          </h2>
          <ul className="flex snap-x gap-4 overflow-x-auto pb-2 [scrollbar-width:none]">
            {suggestions.map((p, i) => (
              <ProductCard
                key={p.id}
                index={i}
                className="w-[200px] shrink-0 snap-start sm:w-[220px] lg:w-[232px]"
                product={{
                  id: p.id,
                  name: p.name,
                  price: formatCents(p.priceCents),
                  image: p.image,
                  rating: p.rating,
                  colorways: p.colorways,
                }}
              />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
