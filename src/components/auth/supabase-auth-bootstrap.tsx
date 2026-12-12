"use client";

import { useEffect } from "react";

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
    void useAuthStore.getState().hydrate(true).then(() => {
      if (!useAuthStore.getState().user) return;
      void useDesignsStore.getState().hydrateFromServer();
      void useCartStore.getState().hydrateFromServer();
      void useOrdersStore.getState().hydrateFromServer();
    });
  }, []);
  return null;
}
