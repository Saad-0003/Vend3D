"use client";

import { useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronDown, ShieldCheck } from "lucide-react";

import { DemoCardPreview } from "@/components/checkout/demo-card-preview";
import { StepFrame } from "@/components/checkout/step-frame";
import { StepErrorBanner, type StepError } from "@/components/checkout/step-error";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { DEFAULT_PAYMENT, paymentSchema, type PaymentValues } from "@/lib/checkout/schemas";
import { useOfflineStore } from "@/stores/offline-store";
import {
  cardBrandLabel,
  digitsOnly,
  detectBrand,
  formatCardNumber,
  formatExpiry,
  last4,
  type CardBrand,
} from "@/lib/payment/card";

/**
 * Step 2 — Payment.
 *
 * This component owns the card fields' state, which is the whole point: it is
 * unmounted the moment the shopper leaves the step, and it also resets its own
 * form on a valid submit, so no card number, expiry or CVC outlives the step
 * (plan.md Phase 9: "Card data stays in the browser"). Only brand + last4 go
 * upward, and those are the only two facts that ever reach the order record.
 *
 * There is no gateway to call. Luhn, expiry and CVC checks are client-side only.
 */
export function PaymentStep({
  summary,
  total,
  onNext,
  onBack,
  error,
}: {
  summary: ReactNode;
  total: string;
  onNext: (card: { brand: CardBrand; last4: string }) => void;
  onBack: () => void;
  error: StepError;
}) {
  const form = useForm<PaymentValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: DEFAULT_PAYMENT,
    mode: "onBlur",
  });
  const online = useOfflineStore((s) => s.status === "online");
  const [flip, setFlip] = useState(false);

  const values = form.watch();
  const brand = detectBrand(values.cardNumber);

  function submit(values: PaymentValues) {
    const detected = detectBrand(values.cardNumber);
    if (!detected) return;
    onNext({ brand: detected, last4: last4(values.cardNumber) });
    // Drop the card data at the same instant the step is left, before the exit
    // animation even finishes.
    form.reset(DEFAULT_PAYMENT);
  }

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit(submit)}
        className="flex min-w-0 flex-col gap-7"
        onFocus={(event) => setFlip(event.target instanceof HTMLInputElement && event.target.name === "cvc")}
      >
        <StepFrame
          title="Demo payment"
          description="Use a test card with a future expiry and a three-digit CVC."
          error={<StepErrorBanner error={error} />}
          actions={
            <>
              <Button
                type="button"
                onClick={onBack}
                variant="ghost"
                className="h-11 rounded-full px-5 text-[var(--ivory)] ring-1 ring-[var(--hairline-strong)] hover:bg-[var(--surface-2)]"
              >
                Back
              </Button>
              <Button
                type="submit"
                disabled={!online}
                className="h-11 rounded-full bg-[var(--lime)] px-6 text-[15px] font-medium text-[var(--ink)] hover:bg-[var(--lime)]/90"
              >
                Continue to review
              </Button>
              {!online ? (
                <p role="status" className="w-full text-center text-[13px] text-[var(--brass)]">
                  Reconnect to place your order
                </p>
              ) : null}
            </>
          }
        >
          {/* Persistent banner — always visible while the payment step is open. */}
          <div className="flex items-start gap-3 rounded-[var(--inner-radius)] border border-[color-mix(in_srgb,var(--lime)_28%,transparent)] bg-[var(--lime-glow)] px-4 py-3">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[var(--lime)]" strokeWidth={1.5} aria-hidden />
            <p className="text-[13px] leading-[1.5] text-[var(--ivory)]">
              <span className="font-medium">Demo payment, no real charge.</span> Only the card brand and last four digits appear on your order.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="cardNumber"
              render={({ field }) => (
                <FormItem className="col-span-2">
                  <div className="flex justify-between gap-2">
                    <FormLabel className="text-sm text-[var(--muted)]">Card number</FormLabel>
                    <span className="text-sm font-medium" aria-live="polite">
                      {brand ? cardBrandLabel(brand) : ""}
                    </span>
                  </div>
                  <FormControl>
                    <Input
                      {...field}
                      inputMode="numeric"
                      autoComplete="cc-number"
                      placeholder="4242 4242 4242 4242"
                      maxLength={19}
                      className="h-11"
                      onChange={(event) => field.onChange(formatCardNumber(event.target.value))}
                      onBlur={field.onBlur}
                    />
                  </FormControl>
                  <FormDescription className="text-[12px]">
                    Visa or Mastercard. Try 4242 4242 4242 4242 for a working demo card.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="cardName"
              render={({ field }) => (
                <FormItem className="col-span-2">
                  <FormLabel className="text-sm text-[var(--muted)]">Cardholder name</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      autoComplete="cc-name"
                      placeholder="AYESHA KHAN"
                      maxLength={80}
                      className="h-11"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="expiry"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-sm text-[var(--muted)]">Expiry</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      inputMode="numeric"
                      autoComplete="cc-exp"
                      placeholder="MM/YY"
                      maxLength={5}
                      className="h-11"
                      onChange={(event) => field.onChange(formatExpiry(event.target.value))}
                      onBlur={field.onBlur}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="cvc"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-sm text-[var(--muted)]">CVC</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      inputMode="numeric"
                      autoComplete="cc-csc"
                      placeholder="123"
                      maxLength={3}
                      className="h-11"
                      onChange={(event) => field.onChange(digitsOnly(event.target.value).slice(0, 3))}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </StepFrame>
      </form>
      <div className="mx-auto w-full min-w-0 max-w-[520px] max-lg:order-first lg:sticky lg:top-24">
        <DemoCardPreview
          number={values.cardNumber}
          name={values.cardName}
          expiry={values.expiry}
          flipped={flip}
          onFlip={() => setFlip(!flip)}
        />
        <details className="group border-t border-[var(--hairline-strong)]">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
            Order summary
            <span className="lux-mono ml-auto">{total}</span>
            <ChevronDown aria-hidden className="size-4 group-open:rotate-180" />
          </summary>
          {summary}
        </details>
      </div>
    </Form>
  );
}
