"use client";

import { useCartStore } from "@/stores/cart-store";
import { Button } from "@/components/ui/button";

export function CartSync() {
  const status = useCartStore((state) => state.syncStatus);
  const retry = useCartStore((state) => state.syncToServer);
  return (
    <div role="status" className="empty:hidden">
      {status === "saving" && <p className="text-sm text-[var(--muted)]">Updating your cart…</p>}
      {status === "failed" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--control-border)] p-4">
          <p className="max-w-prose text-sm leading-relaxed">
            Cart changes are on this device only. Check your connection and product availability before checkout.
          </p>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => void retry()}>Retry sync</Button>
        </div>
      )}
    </div>
  );
}
