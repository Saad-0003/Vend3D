"use client";

import { useEffect } from "react";
import { create } from "zustand";

import {
  ADMIN_PRODUCTS_STORAGE_KEY,
  CATALOG_CHANGED_EVENT,
  mergeCatalogs,
  readLiveCatalog,
  readServerCatalog,
  staticCatalog,
  type LiveCatalog,
} from "@/lib/catalog-live";

/**
 * Reactive mirror of the live catalog. SSR and the first client paint use the
 * shipped array; hydration and admin writes swap in the merged browser records
 * (D-107). Same-tab writes announce themselves, other tabs via `storage`.
 */
type CatalogState = LiveCatalog & {
  hydrated: boolean;
  hydrate: () => Promise<void>;
};

const initial = staticCatalog();
let catalogRequest = 0;

export const useCatalogStore = create<CatalogState>((set) => ({
  ...initial,
  hydrated: false,
  hydrate: async () => {
    const request = ++catalogRequest;
    const local = readLiveCatalog();
    let merged = local;
    try {
      // Dynamic so unit tests (no DATABASE_URL) fall back to the local catalog
      // instead of constructing a Prisma client at import time.
      const { listServerProducts } = await import("@/server/actions/catalog");
      merged = mergeCatalogs(local, readServerCatalog(await listServerProducts()));
    } catch {
      // No DB on this network: the browser-local catalog stays usable (D-107).
    }
    if (request === catalogRequest) set({ ...merged, hydrated: true });
  },
}));

/** Non-reactive read for the repository seam (server actions never call it). */
export function getCatalogSnapshot(): LiveCatalog {
  const { products, configs } = useCatalogStore.getState();
  return { products, configs };
}

export function useLiveCatalog(): CatalogState {
  const state = useCatalogStore();
  const hydrate = useCatalogStore((s) => s.hydrate);

  useEffect(() => {
    void hydrate();
    const onChanged = () => void hydrate();
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === ADMIN_PRODUCTS_STORAGE_KEY) onChanged();
    };
    window.addEventListener(CATALOG_CHANGED_EVENT, onChanged);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(CATALOG_CHANGED_EVENT, onChanged);
      window.removeEventListener("storage", onStorage);
    };
  }, [hydrate]);

  return state;
}
