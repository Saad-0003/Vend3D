"use client";

import { useCartStore } from "@/stores/cart-store";
import { Button } from "@/components/ui/button";

export function CartSync({ checkout = false }: { checkout?: boolean }) {
  const status = useCartStore((state) => state.syncStatus);
  const retry = useCartStore((state) => state.syncToServer);
  return (
    <div role="status" className="empty:hidden">
      {status === "saving" && <p className="text-sm text-[var(--muted)]">Updating your cart…</p>}
      {status === "failed" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--control-border)] p-4">
          <p className="max-w-prose text-sm leading-relaxed">
            {checkout
              ? "Your cart hasn’t synced yet. You can fill in payment details. We’ll retry before placing your order."
              : "Your cart hasn’t synced yet. Check your connection and try again."}
          </p>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => void retry()}>Retry sync</Button>
        </div>
      )}
    </div>
  );
}
