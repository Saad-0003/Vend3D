"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useReducedMotion } from "framer-motion";
import { Workspace } from "@/components/ui/workspace";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { ArrowLeft, Menu, ShoppingBag } from "lucide-react";
import { toast } from "sonner";

import { useAuthAction } from "@/components/auth/auth-gate";
import type { CanvasHandle } from "@/components/studio/three/product-canvas";
import { useModelSource } from "@/components/studio/three/use-model-source";
import { DetailsPanel } from "@/components/studio/studio-customization";
import { StudioPurchase } from "@/components/studio/studio-purchase";
import { studioTools } from "@/components/studio/studio-sidebar";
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
import { loadArtwork } from "@/lib/products/artwork";
import { useAuthStore } from "@/stores/auth-store";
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
  const owner = useAuthStore((s) => s.user?.id);
  const authReady = useAuthStore((s) => s.hydrated);
  const store = useMemo(() => getConfiguratorStore(product, owner), [product, owner]);
  const request = `${owner ?? "guest"}:${product.slug}?${search.toString()}`;
  const [openedKey, setOpenedKey] = useState("");
  const previousOwner = useRef<string | undefined>(undefined);
  const previousStore = useRef(store);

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
  const assetId = configuration.decal?.assetId;
  const [artwork, setArtwork] = useState<{ key: string; url: string } | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const assetKey = owner && assetId ? `${owner}/${assetId}` : null;
  const decalUrl = artwork && artwork.key === assetKey ? artwork.url : null;
  const handle = useRef<CanvasHandle | null>(null);

  /**
   * The design as it was opened: the saved design this URL restores, or the
   * product defaults for a new one. The guard and the "unsaved" wording are
   * measured against this, never against the persisted working copy.
   */
  const [baseline, setBaseline] = useState<Configuration | null>(null);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  /** Set when the leave dialog's "Save design" was chosen; consumed by save. */
  const leaveAfterSave = useRef<string | null>(null);

  const totalCents = selectTotalCents(product, quantity);
  const dirty = isConfigurationDirty(configuration, baseline);

  useEffect(() => {
    if (!authReady || openedKey === request) return;
    let cancelled = false;
    async function restore() {
      const designId = search.get("design");
      const lineId = search.get("line");
      const color = search.get("color");
      if (!store.getState().hydrated) await store.persist.rehydrate();
      if (cancelled) return;
      if (designId && owner) await useDesignsStore.getState().hydrateFromServer();
      else if (lineId && owner) await useCartStore.getState().hydrateFromServer();
      if (cancelled) return;
      const design = designId && owner
        ? useDesignsStore.getState().designs.find((d) => d.id === designId && d.slug === product.slug) : undefined;
      const line = lineId && owner && !designId
        ? useCartStore.getState().lines.find((l) => l.id === lineId && l.slug === product.slug) : undefined;
      const explicit = Boolean(designId || lineId || color);
      const guest = previousOwner.current === undefined && owner && previousStore.current !== store &&
        previousStore.current.getState().updatedAt && previousStore.current.getState().history.present.slug === product.slug
        ? previousStore.current.getState().history.present : undefined;
      const restored = (design ?? line)?.configuration;
      if ((designId || lineId) && !restored) toast.error("This saved item is unavailable. Check your account or return to the library.");
      init(product, color, restored ?? (!designId && !lineId ? guest : undefined), explicit || !!guest);
      if (line) setQuantity(line.qty);
      previousOwner.current = owner;
      previousStore.current = store;
      setBaseline(applyColorParam(product, restored ? parseConfiguration(product, restored) : defaultConfiguration(product), color));
      setOpenedKey(request);
    }
    void restore();
    return () => { cancelled = true; };
  }, [authReady, init, openedKey, owner, product, request, search, setQuantity, store]);

  useEffect(() => {
    if (!assetKey || !assetId) {
      setArtwork(null);
      return;
    }
    const controller = new AbortController();
    let url: string | undefined;
    loadArtwork(assetId, controller.signal).then((blob) => {
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      setArtwork({ key: assetKey, url });
    }).catch(() => {
      if (!controller.signal.aborted) toast.error("Open Artwork to reconnect your missing image.");
    });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [assetId, assetKey]);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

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

  const editingId = search.get("line");
  function handleAddToCart() {
    if (uploading || (configuration.decal && !decalUrl)) {
      toast.error("Wait for artwork to load or reconnect it in Artwork.");
      return;
    }
    const customization = makeCustomization(configuration, quantity);
    const next = {
      slug: product.slug,
      name: product.name,
      configuration: customization.configuration,
      thumbnail: handle.current?.capture("thumbnail") ?? "",
      qty: customization.quantity,
      unitCents: product.priceCents,
    };
    const cart = useCartStore.getState();
    if (editingId ? !cart.replaceLine(editingId, next) : !cart.addLine(next)) {
      toast.error(editingId ? "Check your cart. This item was removed or matches another line." : "Cart limit reached. Check the 10 per design limit or remove another item.");
      return;
    }
    // The design now exists in the cart, so a navigation no longer loses work.
    setBaseline(configuration);
    toast(editingId ? "Cart updated" : "Added to cart", {
      description: `${product.name} × ${quantity}`,
      action: {
        label: "View cart",
        onClick: () => useCartStore.getState().setDrawerOpen(true),
      },
    });
  }

  function handleSaveDesign(name: string) {
    if (uploading || (configuration.decal && !decalUrl)) {
      toast.error("Wait for artwork to load or reconnect it in Artwork.");
      return;
    }
    useDesignsStore.getState().saveDesign({
      name,
      slug: product.slug,
      productName: product.name,
      configuration,
      thumbnail: handle.current?.capture("thumbnail") ?? "",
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
    // Wait for the dialog scroll lock to release before showing the form.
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

  // Keep guest intent handlers mounted while the verified owner takes over.
  const signingIn = owner && openedKey.startsWith(`guest:${product.slug}?`);
  if ((!hydrated || openedKey !== request) && !signingIn) {
    return (
      <div role="status" aria-label="Loading studio">
        <StageWithSidebarSkeleton />
      </div>
    );
  }

  const suggestions = catalog.filter((p) => p.id !== product.slug).slice(0, 4);

  const tools = studioTools({
    product, configuration, reduced, decalUrl,
    onChange: (next) => update(product, next),
    onDecalChange: setPreview,
    onUploading: setUploading,
  });

  return (
    <div className="lux">
      <Workspace tools={tools} defaultTool={tools[0]?.id}
        header={
          <nav id="studio-editor" tabIndex={-1} aria-label="Studio navigation" className="flex h-12 items-center gap-1 px-1 sm:gap-3 sm:px-3 lg:h-14 lg:px-5">
            <Link href="/shop" aria-label="Back to shop" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-[var(--surface-2)]">
              <ArrowLeft size={19} aria-hidden />
            </Link>
            <h1 className="lux-display min-w-0 flex-1 truncate text-[clamp(1.125rem,5.7vw,1.625rem)] leading-tight text-nowrap!" title={product.name}>
              {product.name}
            </h1>
            <a
              href="#studio-purchase"
              aria-label="Save & order"
              title="Save & order"
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full px-2 text-sm font-medium text-[var(--lime)] hover:bg-[var(--surface-2)] sm:px-4"
            >
              <ShoppingBag size={18} aria-hidden />
              <span className="hidden min-[460px]:inline">Save &amp; order</span>
            </a>
            <Popover open={menuOpen} onOpenChange={setMenuOpen}>
              <PopoverTrigger aria-label="Studio menu" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-[var(--surface-2)]"><Menu size={20} aria-hidden /></PopoverTrigger>
              <PopoverContent align="end" aria-label="Studio menu" className="lux flex max-h-[var(--radix-popover-content-available-height)] w-52 flex-col overflow-auto bg-[var(--surface-2)] text-[var(--ivory)]">
                {([["Home", "/"], ["Product details", "#section-details"], ["All products", "/shop"], ["My designs", "/designs"], ["Cart", "/cart"]] as const).map(([label, href]) =>
                  <Link key={href} href={href} onClick={() => setMenuOpen(false)} className="flex min-h-11 items-center hover:text-[var(--lime)]">{label}</Link>)}
              </PopoverContent>
            </Popover>
          </nav>
        }
      >
        <StudioStage
          image={catalog.find((item) => item.id === product.slug)?.image}
          product={product}
          configuration={configuration}
          source={source}
          decalUrl={preview ?? decalUrl}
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

      </Workspace>
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-8 px-4 py-6 sm:px-6 md:px-10 lg:px-12">
      <StudioPurchase
        editing={!!editingId}
        name={product.name}
        quantity={quantity}
        totalCents={totalCents}
        onQuantity={setQuantity}
        onAddToCart={() => run(handleAddToCart)}
        onSaveDesign={(name) => run(() => handleSaveDesign(name))}
        saveOpen={saveOpen}
        onSaveOpenChange={handleSaveOpenChange}
      />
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
          <ul className="flex snap-x gap-4 overflow-x-auto pb-2 [scrollbar-width:none] md:max-lg:grid md:max-lg:grid-cols-3 md:max-lg:gap-6">
            {suggestions.map((p, i) => (
              <ProductCard
                key={p.id}
                index={i}
                className="w-[200px] shrink-0 snap-start sm:w-[220px] md:max-lg:w-auto lg:w-[232px]"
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
    </div>
  );
}
