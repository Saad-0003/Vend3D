"use client";

/**
 * The single data-access seam. Every screen's reads and writes can be routed
 * through this module; the shipped implementation is the browser-local one
 * (static catalog + zustand/localStorage + the mock auth service). Swapping to
 * Supabase/Prisma replaces `setRepository(...)` in one place, not the UI.
 *
 * Screens keep subscribing directly to the zustand stores for reactivity —
 * they are the local repository's backing store, not a competing data source.
 */

import { authService } from "@/lib/auth/service";
import type { AuthUser, SignInInput, SignUpInput } from "@/lib/auth/schemas";
import type { Product } from "@/lib/catalog";
import { getCatalogSnapshot } from "@/stores/catalog-store";
import { buildOrderRecord, type OrderRecord } from "@/lib/checkout/order";
import { reviews, type Review } from "@/data/reviews";
import { useCartStore, type CartLine } from "@/stores/cart-store";
import { useOrdersStore } from "@/stores/orders-store";

export type PlaceOrderInput = Omit<Parameters<typeof buildOrderRecord>[0], "id" | "createdAt"> & {
  id: string;
};

export interface DataRepository {
  products: {
    list(): Product[];
    bySlug(slug: string): Product | undefined;
  };
  reviews: {
    list(): Review[];
  };
  auth: {
    currentUser(): AuthUser | null;
    signIn(input: SignInInput): Promise<boolean>;
    signUp(input: SignUpInput): Promise<boolean>;
    signOut(): Promise<void>;
  };
  cart: {
    lines(): CartLine[];
    subtotalCents(): number;
    add(line: Omit<CartLine, "id" | "qty"> & { qty: number }): string;
    setQty(id: string, qty: number): void;
    remove(id: string): void;
    clear(): void;
  };
  orders: {
    list(): OrderRecord[];
    byId(id: string): OrderRecord | undefined;
    /** Idempotent on checkoutKey; clears the cart only after a successful write. */
    place(input: PlaceOrderInput): OrderRecord;
  };
}

export const localRepository: DataRepository = {
  products: {
    list: () => getCatalogSnapshot().products,
    bySlug: (slug) => getCatalogSnapshot().products.find((product) => product.id === slug),
  },
  reviews: {
    list: () => reviews,
  },
  auth: {
    currentUser: () => authService.getCurrentUser(),
    signIn: async (input) => (await authService.signIn(input)).ok,
    signUp: async (input) => (await authService.signUp(input)).ok,
    signOut: () => authService.signOut(),
  },
  cart: {
    lines: () => useCartStore.getState().lines,
    subtotalCents: () => {
      const lines = useCartStore.getState().lines;
      return lines.reduce((sum, line) => sum + line.unitCents * line.qty, 0);
    },
    add: (line) => useCartStore.getState().addLine(line),
    setQty: (id, qty) => useCartStore.getState().setQty(id, qty),
    remove: (id) => useCartStore.getState().removeLine(id),
    clear: () => useCartStore.getState().clear(),
  },
  orders: {
    list: () => useOrdersStore.getState().orders,
    byId: (id) => useOrdersStore.getState().findOrder(id),
    place: (input) => {
      const record = useOrdersStore.getState().placeOrder(input);
      try {
        useCartStore.getState().clear();
      } catch {
        // A quota failure must not turn a placed order into an error.
      }
      return record;
    },
  },
};

let activeRepository: DataRepository = localRepository;

/** The one swap point: call at app boot with a Supabase-backed implementation. */
export function setRepository(next: DataRepository): void {
  activeRepository = next;
}

export function getRepository(): DataRepository {
  return activeRepository;
}

/** Default export for modules that only need the shipped implementation. */
export const repository: DataRepository = {
  products: {
    list: () => getRepository().products.list(),
    bySlug: (slug) => getRepository().products.bySlug(slug),
  },
  reviews: {
    list: () => getRepository().reviews.list(),
  },
  auth: {
    currentUser: () => getRepository().auth.currentUser(),
    signIn: (input) => getRepository().auth.signIn(input),
    signUp: (input) => getRepository().auth.signUp(input),
    signOut: () => getRepository().auth.signOut(),
  },
  cart: {
    lines: () => getRepository().cart.lines(),
    subtotalCents: () => getRepository().cart.subtotalCents(),
    add: (line) => getRepository().cart.add(line),
    setQty: (id, qty) => getRepository().cart.setQty(id, qty),
    remove: (id) => getRepository().cart.remove(id),
    clear: () => getRepository().cart.clear(),
  },
  orders: {
    list: () => getRepository().orders.list(),
    byId: (id) => getRepository().orders.byId(id),
    place: (input) => getRepository().orders.place(input),
  },
};
