"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

import { CheckoutProgress } from "@/components/checkout/checkout-progress";
import { useAuthAction } from "@/components/auth/auth-gate";
import { DetailsStep } from "@/components/checkout/details-step";
import { OrderSummaryCard } from "@/components/checkout/order-summary-card";
import { PaymentStep } from "@/components/checkout/payment-step";
import { ReviewStep } from "@/components/checkout/review-step";
import type { StepError } from "@/components/checkout/step-error";
import { ChevronRight } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { matchesReview, orderTotals } from "@/lib/checkout/order";
import { formatCents } from "@/lib/format";
import { CartSync } from "@/components/cart/cart-sync";
import { PageShell } from "@/components/ui/page-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { DEFAULT_DETAILS, type DetailsValues } from "@/lib/checkout/schemas";
import type { CardBrand } from "@/lib/payment/card";
import { repository } from "@/lib/data/repository";
import { useAuthStore } from "@/stores/auth-store";
import { useOrdersStore } from "@/stores/orders-store";
import { settleCart, useCartStore } from "@/stores/cart-store";
import { useOfflineStore } from "@/stores/offline-store";

/** EASE — the single curve the whole system animates on. */
const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * `/checkout` — three steps in one screen (plan.md Phase 9).
 *
 * The screen owns the validated values only: details, plus the two card facts
 * that survive a payment step (brand, last4). Each step owns its own form, so
 * leaving a step unmounts that form — the card fields physically cannot outlive
 * the payment step, which is the requirement plan.md puts on the money path.
 */
export function CheckoutScreen() {
  const router = useRouter();
  const run = useAuthAction();
  const reduced = useReducedMotion();

  const lines = useCartStore((s) => s.lines);
  const [reviewed, setReviewed] = useState<typeof lines | null>(null);
  const hydrated = useCartStore((s) => s.hydrated);
  const hydrate = useCartStore((s) => s.hydrate);

  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [details, setDetails] = useState<DetailsValues>(DEFAULT_DETAILS);
  const [card, setCard] = useState<{ brand: CardBrand; last4: string } | null>(null);
  const [error, setError] = useState<StepError>(null);
  const [placing, setPlacing] = useState(false);

  const errorNonce = useRef(0);
  /** Scroll/focus target for the currently mounted step. */
  const stepRef = useRef<HTMLDivElement | null>(null);
  /** Set once an order is placed, so the empty-cart guard never fights the redirect. */
  const submitting = useRef(false);
  const placedRef = useRef(false);
  /** One key per checkout attempt: a retry of the same submit must not double-order. */
  const checkoutKeyRef = useRef<string | null>(null);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  // Guard: no cart, no checkout.
  useEffect(() => {
    if (!hydrated || placedRef.current) return;
    if (lines.length === 0) router.replace("/cart");
  }, [hydrated, lines.length, router]);

  function fail(message: string) {
    errorNonce.current += 1;
    setError({ message, nonce: errorNonce.current });
  }

  function goTo(next: number) {
    setDirection(next > step ? 1 : -1);
    setStep(next);
    setError(null);
  }

  // Every step change (next, back, or a re-entry) opens at the top and moves
  // focus to the new step's heading. AnimatePresence delays the new mount, so
  // wait with rAF for the container carrying this step's marker.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    let frameId = 0;
    let frames = 0;
    function focusHeading() {
      const node = stepRef.current;
      if (node?.getAttribute("data-step") === String(step)) {
        const heading = node.querySelector("h1, h2, h3") as HTMLElement | null;
        if (heading) {
          heading.tabIndex = -1;
          heading.focus({ preventScroll: true });
          return;
        }
      }
      if (frames++ < 90) frameId = requestAnimationFrame(focusHeading);
    }
    frameId = requestAnimationFrame(focusHeading);
    return () => cancelAnimationFrame(frameId);
  }, [step, reduced]);

  function handleDetailsNext(values: DetailsValues) {
    if (useOfflineStore.getState().status !== "online") {
      fail("Reconnect to continue to payment.");
      return;
    }
    // The demo card form is local. Retry the cart in parallel, never the order.
    const cart = useCartStore.getState();
    if (cart.syncStatus === "failed") void cart.syncToServer();
    setDetails(values);
    goTo(1);
  }

  /** Keeps the order summary's shipping line live while the shopper picks one. */
  function handleShippingChange(shippingMethodId: DetailsValues["shippingMethodId"]) {
    setDetails((previous) => ({ ...previous, shippingMethodId }));
  }

  function handlePaymentNext(next: { brand: CardBrand; last4: string }) {
    setReviewed(lines);
    setCard(next);
    goTo(2);
  }

  async function handlePlaceOrder() {
    if (submitting.current || placedRef.current || !card) return;

    if (!matchesReview(reviewed, lines)) {
      fail("Your cart changed. Review the updated items and total, then place the order again.");
      setReviewed(lines);
      return;
    }

    // Never queue an order: a disconnected attempt is refused, not stored.
    if (useOfflineStore.getState().status !== "online") {
      fail("Reconnect to place your order.");
      return;
    }

    // Pre-flight so the button never spins for nothing.
    if (useCartStore.getState().lines.length === 0) {
      fail("Your cart is empty. Add something before placing the order.");
      return;
    }

    const owner = useAuthStore.getState().user?.id;
    submitting.current = true;
    setPlacing(true);
    setError(null);
    try {
      const cart = useCartStore.getState();
      if (cart.syncStatus === "failed") await cart.syncToServer();
      if (!(await settleCart())) {
        fail("We couldn’t confirm your cart. Check your connection and retry sync before placing the order.");
        return;
      }
      if (useAuthStore.getState().user?.id !== owner) return;
      const snapshot = useCartStore.getState().lines;
      if (!matchesReview(reviewed, snapshot)) {
        setReviewed(snapshot);
        fail("Your cart changed. Check the items and total before placing your order.");
        return;
      }
      checkoutKeyRef.current ??= newCheckoutKey();
      const result = await repository.orders.place({
        checkoutKey: checkoutKeyRef.current,
        reviewed: snapshot.map(({ id, qty, unitCents }) => ({ id, qty, unitCents })),
        address: {
          fullName: details.fullName,
          email: details.email,
          phone: details.phone,
          address: details.address,
          city: details.city,
          province: details.province,
          postalCode: details.postalCode ?? "",
        },
        shippingMethodId: details.shippingMethodId,
        cardBrand: card.brand,
        cardLast4: card.last4,
      });
      if (useAuthStore.getState().user?.id !== owner) return;
      if (!result.ok) {
        fail(result.error);
        if (result.error.includes("prices changed")) await useCartStore.getState().hydrateFromServer();
        return;
      }
      const record = result.order;
      placedRef.current = true;
      useOrdersStore.setState(({ orders }) => ({
        orders: [record, ...orders.filter((item) => item.checkoutKey !== record.checkoutKey)].slice(0, 100),
      }));
      if (useCartStore.getState().lines === snapshot) useCartStore.setState({ lines: [] });
      window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
      router.push(`/order/${record.id}`);
    } catch {
      fail("We could not confirm the order. Retry here to check the same order.");
    } finally {
      submitting.current = false;
      setPlacing(false);
    }
  }

  const ready = hydrated && lines.length > 0;
  const summary = <OrderSummaryCard lines={lines} shippingMethodId={details.shippingMethodId} />;
  const totals = orderTotals(lines, details.shippingMethodId);

  return (
    <PageShell aria-label="Checkout" className="lux flex flex-col gap-4 py-3 md:gap-6 md:py-8">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-3 md:gap-4 md:pb-5">
        <h1 className="lux-display text-4xl md:text-5xl">Checkout</h1>
        <CheckoutProgress current={step} />
        {ready && step !== 1 && (
          <Dialog>
            <DialogTrigger className="flex min-h-11 w-full items-center gap-2 rounded-xl bg-[var(--surface-2)] px-4 text-sm lg:hidden">
              Order summary
              <span className="lux-tabular ml-auto font-medium" aria-live="polite">
                {formatCents(totals.totalCents)}
              </span>
              <ChevronRight className="size-4" aria-hidden />
            </DialogTrigger>
            <DialogContent className="lux top-0 right-0 left-auto h-dvh max-h-dvh max-w-[420px] translate-x-0 translate-y-0 content-start rounded-none bg-[var(--surface-1)] p-0 pt-11 data-open:slide-in-from-right data-closed:slide-out-to-right sm:max-w-[420px]">
              <DialogTitle className="sr-only">Order summary</DialogTitle>
              <DialogDescription className="sr-only">Items, shipping and total for this demo order.</DialogDescription>
              {summary}
            </DialogContent>
          </Dialog>
        )}
      </header>
      {step === 2 && !matchesReview(reviewed, lines) && <p role="alert">Cart updated. Review the new total before confirming.</p>}

      <CartSync checkout />
      {!hydrated ? (
        <CheckoutSkeleton />
      ) : !ready ? (
        <Skeleton role="status" aria-label="Loading checkout" className="h-64 w-full rounded-[var(--card-radius)]" />
      ) : (
        <div className="min-w-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step}
              ref={stepRef}
              data-step={step}
              className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(320px,1fr)] lg:gap-8"
              initial={reduced ? { opacity: 0 } : { opacity: 0, x: direction * 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, x: direction * -24 }}
              transition={{ duration: reduced ? 0 : 0.2, ease: EASE }}
            >
              {step === 0 ? (
                <DetailsStep
                  defaultValues={details}
                  onNext={handleDetailsNext}
                  onShippingChange={handleShippingChange}
                  error={error}
                />
              ) : null}
              {step === 1 ? (
                <PaymentStep
                  onNext={handlePaymentNext}
                  onBack={() => goTo(0)}
                  error={error}
                  summary={summary}
                  total={formatCents(totals.totalCents)}
                />
              ) : null}
              {step === 2 ? (
                <ReviewStep
                  details={details}
                  card={card ?? { brand: "VISA", last4: "0000" }}
                  placing={placing}
                  onBack={() => goTo(1)}
                  onPlaceOrder={() => run(handlePlaceOrder)}
                  error={error}
                />
              ) : null}
              {step !== 1 && <div className="hidden lg:sticky lg:top-24 lg:block">{summary}</div>}
            </motion.div>
          </AnimatePresence>
        </div>
      )}
    </PageShell>
  );
}

function CheckoutSkeleton() {
  return (
    <div role="status" aria-label="Loading checkout" className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(320px,1fr)]">
      <div className="flex flex-col gap-5">
        <Skeleton className="h-8 w-48 rounded-[var(--inner-radius)]" />
        <Skeleton className="h-11 w-full rounded-[var(--inner-radius)]" />
        <Skeleton className="h-11 w-full rounded-[var(--inner-radius)]" />
        <Skeleton className="h-11 w-2/3 rounded-[var(--inner-radius)]" />
        <Skeleton className="h-12 w-40 rounded-full" />
      </div>
      <Skeleton className="h-72 w-full rounded-[var(--card-radius)]" />
    </div>
  );
}

function newCheckoutKey(): string {
  return crypto.randomUUID();
}
