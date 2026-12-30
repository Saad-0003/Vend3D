"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { pullCart, pushCart } from "@/lib/backend-sync";
import { clearCartSync, enqueueCartSync, hasPendingCartSync } from "@/lib/offline/cart-queue";
import type { Configuration } from "@/lib/products/configuration";
import { clampQuantity, configurationKey } from "@/lib/products/customization";
import { connectionStatus } from "@/stores/offline-store";

/**
 * Client cart mirror. Phase 8 makes the server the source of truth; until then
 * this store holds the lines so the navbar badge, drawer and /cart work end to
 * end. `unitCents` is a snapshot taken at add-time, matching the Phase 8 contract.
 */
export type CartLine = {
  id: string;
  slug: string;
  name: string;
  configuration: Configuration;
  /** `data:` URL of the stage snapshot, or empty when capture was unavailable. */
  thumbnail: string;
  qty: number;
  unitCents: number;
};

export const CART_QTY_MAX = 10;

type CartState = {
  lines: CartLine[];
  syncStatus: "idle" | "saving" | "failed";
  drawerOpen: boolean;
  /** Bumped on every add so the navbar badge can replay its pop animation. */
  pulse: number;
  /** False until localStorage has been read, so the UI never shows a stale empty cart. */
  hydrated: boolean;
};

type CartActions = {
  replaceLine: (id: string, next: Omit<CartLine, "id">) => boolean;
  addLine: (line: Omit<CartLine, "id" | "qty"> & { qty: number }) => string;
  setDrawerOpen: (open: boolean) => void;
  removeLine: (id: string) => void;
  setQty: (id: string, qty: number) => void;
  /** Empties the cart after a successful order (Phase 9 checkout). */
  clear: () => void;
  hydrate: () => void;
  hydrateFromServer: () => Promise<void>;
  syncToServer: () => Promise<void>;
};

let writing: Promise<void> = Promise.resolve();

function mirrorCart() {
  const snapshot = useCartStore.getState().lines;
  enqueueCartSync();
  useCartStore.setState({ syncStatus: "saving" });
  writing = writing.then(async () => {
    if (snapshot === useCartStore.getState().lines) await writeCart(snapshot);
  });
  return writing;
}

export async function settleCart() {
  await writing;
  return useCartStore.getState().syncStatus === "idle" && !hasPendingCartSync();
}

async function writeCart(snapshot: CartLine[]): Promise<void> {
  // Offline mutations stay in this persisted store and leave a pending marker;
  // recovery calls syncToServer() again once a real request has succeeded.
  if (connectionStatus() !== "online") {
    enqueueCartSync();
    useCartStore.setState({ syncStatus: "failed" });
    return;
  }
  const rows = await pushCart(snapshot);
  if (useCartStore.getState().lines !== snapshot) return;
  if (rows && rows.length === snapshot.length) {
    useCartStore.setState({ lines: rows, syncStatus: "idle" });
    clearCartSync();
  } else {
    useCartStore.setState({ syncStatus: "failed" });
    enqueueCartSync();
  }
}

export const useCartStore = create<CartState & CartActions>()(
  persist(
    (set, get) => ({
      lines: [],
      syncStatus: "idle",
      drawerOpen: false,
      pulse: 0,
      hydrated: false,

      replaceLine(id, next) {
        const current = get().lines.find((line) => line.id === id);
        if (!current || current.slug !== next.slug || next.qty !== clampQuantity(next.qty) ||
            get().lines.some((line) => line.id !== id && configurationKey(line.configuration) === configurationKey(next.configuration))) return false;
        set((s) => ({ lines: s.lines.map((line) => line.id === id ? { ...next, id } : line) }));
        void mirrorCart();
        return true;
      },

      addLine(input) {
        const qty = clampQuantity(input.qty);
        // Same product + same design is one line: adding twice increases the
        // quantity instead of creating a duplicate (plan.md Phase 8 edge case).
        const key = configurationKey(input.configuration);
        const existing = get().lines.find((l) => configurationKey(l.configuration) === key);
        if (existing) {
          if (existing.qty + qty > CART_QTY_MAX) return "";
          const merged = existing.qty + qty;
          set((s) => ({
            lines: s.lines.map((l) => (l.id === existing.id ? { ...l, qty: merged, unitCents: input.unitCents } : l)),
            pulse: s.pulse + 1,
          }));
          void mirrorCart();
          return existing.id;
        }
        if (get().lines.length >= 50) return "";
        const id = crypto.randomUUID();
        set((s) => ({
          lines: [...s.lines, { ...input, qty, id }],
          pulse: s.pulse + 1,
        }));
        void mirrorCart();
        return id;
      },

      setDrawerOpen(open) {
        set({ drawerOpen: open });
      },

      removeLine(id) {
        set((s) => ({ lines: s.lines.filter((l) => l.id !== id) }));
        void mirrorCart();
      },

      setQty(id, qty) {
        const clamped = clampQuantity(qty);
        set((s) => ({ lines: s.lines.map((l) => (l.id === id ? { ...l, qty: clamped } : l)) }));
        void mirrorCart();
      },

      clear() {
        set({ lines: [] });
        void mirrorCart();
      },

      hydrate() {
        if (get().hydrated) return;
        void useCartStore.persist.rehydrate();
        set({ hydrated: true });
      },

      async hydrateFromServer() {
        if (hasPendingCartSync()) {
          set({ syncStatus: "failed" });
          return;
        }
        const snapshot = get().lines;
        const rows = await pullCart();
        if (rows && get().lines === snapshot && !hasPendingCartSync()) set({ lines: rows, hydrated: true });
      },

      syncToServer: mirrorCart,
    }),
    {
      name: "vend3d-cart",
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      // Only the lines persist. Drawer state and the pulse counter are per-visit.
      partialize: (s) => ({ lines: s.lines }),
    },
  ),
);

/** Count shown on the navbar badge: total units, not distinct lines. */
export function selectCartCount(lines: CartLine[]): number {
  return lines.reduce((sum, l) => sum + l.qty, 0);
}

export function selectSubtotalCents(lines: CartLine[]): number {
  return lines.reduce((sum, l) => sum + l.unitCents * l.qty, 0);
}
