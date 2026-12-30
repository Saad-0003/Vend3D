"use client";

import { useEffect } from "react";

import { setCartOwner } from "@/lib/offline/cart-queue";
import { setAuthService } from "@/lib/auth/service";
import { supabaseAuthService } from "@/lib/auth/supabase-service";
import { useAuthStore } from "@/stores/auth-store";
import { useCartStore } from "@/stores/cart-store";
import { useDesignsStore } from "@/stores/designs-store";
import { useOrdersStore } from "@/stores/orders-store";

/** Installs the cookie-backed auth service and re-reads the server session. */
export function SupabaseAuthBootstrap() {
  useEffect(() => {
    setAuthService(supabaseAuthService);
    let current: string | null | undefined;
    function refresh() {
      const { user, hydrated } = useAuthStore.getState();
      if (!hydrated || current === (user?.id ?? null)) return;
      current = user?.id ?? null;
      // Reset memory before loading the verified account, including modal sign-ins.
      useCartStore.persist.setOptions({ name: "vend3d-cart:guest" });
      useOrdersStore.persist.setOptions({ name: "vend3d-orders:guest" });
      useDesignsStore.persist.setOptions({ name: "vend3d-designs:guest" });
      useCartStore.setState({ lines: [], drawerOpen: false, syncStatus: "idle" });
      useOrdersStore.setState({ orders: [] });
      useDesignsStore.setState({ designs: [] });
      setCartOwner(current);
      if (!current) return;
      useCartStore.persist.setOptions({ name: `vend3d-cart:${current}` });
      useOrdersStore.persist.setOptions({ name: `vend3d-orders:${current}` });
      useDesignsStore.persist.setOptions({ name: `vend3d-designs:${current}` });
      void useCartStore.persist.rehydrate();
      void useOrdersStore.persist.rehydrate();
      void useDesignsStore.persist.rehydrate();
      void useDesignsStore.getState().hydrateFromServer();
      void useCartStore.getState().hydrateFromServer();
      void useOrdersStore.getState().hydrateFromServer();
    }
    void useAuthStore.getState().hydrate(true).then(refresh);
    const unsubscribe = useAuthStore.subscribe(refresh);
    function receive(event: StorageEvent) {
      if (!current || event.key !== `vend3d-cart:${current}`) return;
      const cart = useCartStore.getState();
      if (cart.syncStatus !== "idle") {
        if (cart.syncStatus === "saving") useCartStore.setState({ syncStatus: "failed" });
        return;
      }
      void useCartStore.persist.rehydrate();
    }
    window.addEventListener("storage", receive);
    return () => {
      window.removeEventListener("storage", receive);
      unsubscribe();
    };
  }, []);
  return null;
}
