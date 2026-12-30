"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { ProductConfig } from "@/lib/products/config";
import {
  applyColorParam,
  defaultConfiguration,
  parseConfiguration,
  totalCents,
  type Configuration,
} from "@/lib/products/configuration";
import { commit, createHistory, redo, undo, type History } from "@/lib/products/history";

/**
 * One configurator state per product. Stores are keyed by slug so switching
 * products never leaks one product's colours or decals into another. The store
 * is created once per slug and reused by the screen.
 */
export type ConfiguratorState = {
  history: History<Configuration>;
  updatedAt: number;
  quantity: number;
  /** Set once the URL/persisted state has been reconciled with the product config. */
  hydrated: boolean;
};

type Actions = {
  init: (product: ProductConfig, colorParam: string | null, saved?: unknown, explicit?: boolean) => void;
  update: (product: ProductConfig, next: Configuration) => void;
  setQuantity: (qty: number) => void;
  undo: () => void;
  redo: () => void;
  reset: (product: ProductConfig) => void;
};

const stores = new Map<string, ReturnType<typeof createConfiguratorStore>>();

function createConfiguratorStore(slug: string, product: ProductConfig) {
  return create<ConfiguratorState & Actions>()(
    persist(
      (set, get) => ({
        history: createHistory(defaultConfiguration(product)),
        updatedAt: 0,
        quantity: 1,
        hydrated: false,

        init(p, colorParam, saved, explicit) {
          if (get().hydrated && !explicit) return;
          const restored = get().history.present;
          // A saved design replaces the in-progress state; it is still reconciled
          // through the same validator, so tampered or stale JSON falls back safely.
          const base = saved || explicit ? parseConfiguration(p, saved ?? defaultConfiguration(p)) : parseConfiguration(p, restored);
          const withColor = applyColorParam(p, base, colorParam);
          set({ history: createHistory(withColor), hydrated: true, quantity: 1 });
        },

        update(p, next) {
          const reconciled = parseConfiguration(p, next);
          set((s) => ({ updatedAt: Date.now(), history: commit(s.history, reconciled) }));
        },

        setQuantity(qty) {
          set({ quantity: Math.min(10, Math.max(1, Math.round(qty))) });
        },

        undo() {
          set((s) => ({ updatedAt: Date.now(), history: undo(s.history) }));
        },

        redo() {
          set((s) => ({ updatedAt: Date.now(), history: redo(s.history) }));
        },

        reset(p) {
          set((s) => ({ updatedAt: Date.now(), history: commit(s.history, defaultConfiguration(p)) }));
        },
      }),
      {
        name: `vend3d-configurator:${slug}`,
        storage: createJSONStorage(() => localStorage),
        skipHydration: true,
        // Only the present configuration persists; history and transient flags do not.
        partialize: (s) => ({ updatedAt: s.updatedAt, history: { past: [], present: s.history.present, future: [] } }),
      },
    ),
  );
}

/** Store for a product slug. Created lazily so an unknown slug never reaches here. */
export function getConfiguratorStore(product: ProductConfig, owner = "guest") {
  const key = `${owner}:${product.slug}`;
  let store = stores.get(key);
  if (!store) {
    store = createConfiguratorStore(key, product);
    stores.set(key, store);
  }
  return store;
}

/** Price for the current quantity. Integer cents throughout; formatting happens at the UI edge. */
export function selectTotalCents(product: ProductConfig, quantity: number): number {
  return totalCents(product.priceCents, quantity);
}

export function forgetConfiguratorDrafts(owner: string) {
  for (const key of stores.keys()) {
    if (key.startsWith(`${owner}:`)) stores.delete(key);
  }
}
