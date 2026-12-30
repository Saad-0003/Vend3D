"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ArrowRight } from "lucide-react";

import { PageHeader } from "@/components/ui/page-header";
import { CartSync } from "@/components/cart/cart-sync";
import { PageShell } from "@/components/ui/page-shell";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CartEmpty } from "@/components/cart/cart-empty";
import { CartLineList } from "@/components/shared/cart-line-item";
import { formatCents } from "@/lib/format";
import { selectCartCount, selectSubtotalCents, useCartStore } from "@/stores/cart-store";

/**
 * `/cart`: line items on the left, a sticky summary on the right. Shipping is
 * calculated at checkout, as plan.md defines no shipping rule and no promo codes,
 * so neither a promo field nor a shipping figure is shown here.
 */
export function CartScreen() {
  const lines = useCartStore((s) => s.lines);
  const hydrated = useCartStore((s) => s.hydrated);
  const hydrate = useCartStore((s) => s.hydrate);
  const count = selectCartCount(lines);
  const subtotal = selectSubtotalCents(lines);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  return (
    <PageShell aria-label="Cart" className="lux flex flex-col gap-10">
      <PageHeader
        eyebrow="Cart"
        title="Your cart."
        intro={hydrated && lines.length > 0 ? `${count} ${count === 1 ? "item" : "items"} ready. Shipping is calculated at checkout.` : undefined}
      />

      <CartSync />
      {!hydrated ? (
        <div role="status" aria-label="Loading cart" className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="flex flex-col gap-3">
            <Skeleton className="h-36 w-full rounded-[var(--inner-radius)]" />
            <Skeleton className="h-36 w-full rounded-[var(--inner-radius)]" />
          </div>
          <Skeleton className="h-64 w-full rounded-[var(--card-radius)]" />
        </div>
      ) : lines.length === 0 ? (
        <CartEmpty />
      ) : (
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
          <CartLineList lines={lines} />

          <aside
            aria-label="Order summary"
            className="flex flex-col gap-5 rounded-[var(--card-radius)] border border-[var(--hairline)] bg-[var(--surface-1)] p-6 [box-shadow:var(--inner-highlight)] lg:sticky lg:top-[96px]"
          >
            <h2 className="lux-display text-[22px] text-[var(--ivory)]">Summary</h2>

            <dl className="flex flex-col gap-3 text-[15px]">
              <div className="flex items-baseline justify-between">
                <dt className="text-[var(--muted)]">Subtotal</dt>
                <dd className="lux-mono lux-tabular text-[var(--ivory)]">{formatCents(subtotal)}</dd>
              </div>
              <div className="flex items-baseline justify-between">
                <dt className="text-[var(--muted)]">Shipping</dt>
                <dd className="text-[13px] text-[var(--muted)]">Calculated at checkout</dd>
              </div>
            </dl>

            <div className="flex items-baseline justify-between border-t border-[var(--hairline)] pt-5">
              <span className="lux-mono text-[11px] tracking-[0.16em] text-[var(--muted)] uppercase">Before shipping</span>
              <span className="lux-mono lux-tabular text-[24px] text-[var(--ivory)]" aria-live="polite">
                <span key={subtotal} className="price-change">{formatCents(subtotal)}</span>
              </span>
            </div>

            <Button asChild className="h-12 rounded-full bg-signal text-[15px] font-medium text-on-signal hover:bg-white">
              <Link href="/checkout">
                Checkout
                <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden />
              </Link>
            </Button>

            <p className="lux-mono text-center text-[10px] tracking-[0.14em] text-[var(--muted)] uppercase">
              Demo checkout · No real charge
            </p>
          </aside>
        </div>
      )}
    </PageShell>
  );
}
