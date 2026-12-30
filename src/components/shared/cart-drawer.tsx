"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CartEmpty } from "@/components/cart/cart-empty";
import { CartLineList } from "@/components/shared/cart-line-item";
import { formatCents } from "@/lib/format";
import { selectCartCount, selectSubtotalCents, useCartStore } from "@/stores/cart-store";

/**
 * Right-side cart Sheet, mounted once in the root layout. Opened through
 * `drawerOpen`. Uses the same line item as `/cart`, so chips, stepper and remove
 * behave identically in both places.
 */
export function CartDrawer() {
  const open = useCartStore((s) => s.drawerOpen);
  const setOpen = useCartStore((s) => s.setDrawerOpen);
  const lines = useCartStore((s) => s.lines);
  const hydrate = useCartStore((s) => s.hydrate);
  const count = selectCartCount(lines);
  const subtotal = selectSubtotalCents(lines);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
        <DialogPrimitive.Content
          className="lux fixed inset-y-3 right-3 z-50 flex w-[calc(100%-1.5rem)] max-w-[440px] flex-col gap-5 rounded-[var(--card-radius)] border border-[var(--hairline)] bg-[var(--surface-1)] p-4 sm:p-6 outline-none [box-shadow:var(--soft-shadow)] transition-transform duration-200 data-[state=closed]:translate-x-[110%] data-[state=open]:translate-x-0"
        >
          <header className="flex items-center justify-between gap-4">
            <div className="flex items-baseline gap-3">
              <DialogPrimitive.Title className="lux-display text-[26px] text-[var(--ivory)]">
                Your cart
              </DialogPrimitive.Title>
              <span className="lux-mono lux-tabular text-[12px] text-[var(--muted)]" aria-live="polite">
                {count} {count === 1 ? "item" : "items"}
              </span>
            </div>
            <DialogPrimitive.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close cart" className="size-11 rounded-full text-[var(--muted)] hover:text-[var(--ivory)]">
                <X className="size-4" strokeWidth={1.5} aria-hidden />
              </Button>
            </DialogPrimitive.Close>
          </header>

          <DialogPrimitive.Description className="sr-only">
            Review your cart, change quantities, or continue to checkout.
          </DialogPrimitive.Description>

          {lines.length === 0 ? (
            <CartEmpty onBrowse={() => setOpen(false)} />
          ) : (
            <>
              <div className="min-h-0 flex-1 overflow-y-auto pr-1 [scrollbar-color:var(--hairline-strong)_transparent] [scrollbar-width:thin]">
                <CartLineList lines={lines} compact />
              </div>

              <footer className="flex flex-col gap-2 border-t border-[var(--hairline)] pt-3">
                <div className="flex items-baseline justify-between">
                  <span className="lux-mono text-[11px] tracking-[0.16em] text-[var(--muted)] uppercase">Subtotal</span>
                  <span className="lux-mono lux-tabular text-[20px] text-[var(--ivory)]" aria-live="polite">
                    {formatCents(subtotal)}
                  </span>
                </div>
                <p className="text-[13px] text-[var(--muted)]">
                  Shipping calculated at checkout
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <Button asChild variant="ghost" className="h-12 rounded-full text-[var(--ivory)] ring-1 ring-[var(--hairline-strong)] hover:bg-[var(--surface-2)]">
                    <Link href="/cart" onClick={() => setOpen(false)}>View cart</Link>
                  </Button>
                  <Button asChild className="h-12 rounded-full bg-[var(--ivory)] text-[var(--ink)] hover:bg-[var(--ivory)]/90">
                    <Link href="/checkout" onClick={() => setOpen(false)}>Checkout</Link>
                  </Button>
                </div>
              </footer>
            </>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
