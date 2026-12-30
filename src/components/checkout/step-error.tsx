"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle } from "lucide-react";

/**
 * A step-level error: the message plus a nonce. The nonce re-keys the banner so
 * the same message twice receives focus again.
 */
export type StepError = { message: string; nonce: number } | null;

/**
 * Focus the new error when a submission fails.
 */
export function StepErrorBanner({ error }: { error: StepError }) {
  const reduced = useReducedMotion();

  return (
    <AnimatePresence mode="wait">
      {error ? (
        <motion.div
          key={error.nonce}
          role="alert"
          tabIndex={-1}
          ref={focusError}
          initial={reduced ? { opacity: 0 } : { opacity: 0, x: 0 }}
          animate={reduced ? { opacity: 1 } : { opacity: 1, x: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0 : 0.2, ease: "easeOut" }}
          className="flex scroll-mt-28 items-start gap-3 rounded-[var(--inner-radius)] border border-[color-mix(in_srgb,var(--destructive)_40%,transparent)] bg-[color-mix(in_srgb,var(--destructive)_10%,transparent)] px-4 py-3"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-[var(--destructive)]" strokeWidth={1.5} aria-hidden />
          <p className="type-body-md text-[var(--destructive)]">{error.message}</p>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function focusError(node: HTMLDivElement | null) {
  node?.focus();
}
