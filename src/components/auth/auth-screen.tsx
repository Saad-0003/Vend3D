"use client";

import { motion, useReducedMotion } from "framer-motion";

import { AuthForm } from "@/components/auth/auth-form";
import { AuthStage } from "@/components/auth/auth-stage";
import { GoogleButton } from "@/components/auth/google-button";

/** EASE from `components/home/motion.ts` — the system's single curve. */
const EASE = [0.22, 1, 0.36, 1] as const;

type Mode = "signin" | "signup";

const COPY: Record<
  Mode,
  {
    title: string;
    description: string;
    prompt: string;
    otherLabel: string;
    otherHref: string;
  }
> = {
  signin: {
    title: "Sign in",
    description: "Sign in to keep your designs and orders in your account.",
    prompt: "No account yet?",
    otherLabel: "Create one",
    otherHref: "/signup",
  },
  signup: {
    title: "Create account",
    description: "Create an account to keep your designs and orders together.",
    prompt: "Already have an account?",
    otherLabel: "Sign in",
    otherHref: "/login",
  },
};

/**
 * The one auth-page layout: the shared 3D stage beside the form card, sized to
 * the viewport minus the floating navbar. Login and signup pass only their mode
 * and sanitised `?next=`, so the two screens cannot drift.
 *
 * `--site-header-height` is the header's 4px top padding plus its 56px bar
 * (`site-header.tsx`); the card and stage below it fill the rest of 100dvh.
 */
export function AuthScreen({ mode, next }: { mode: Mode; next: string }) {
  const reduced = useReducedMotion();
  const copy = COPY[mode];
  const otherHref = `${copy.otherHref}?next=${encodeURIComponent(next)}`;

  return (
    <motion.div
      className="auth-screen lux flex min-h-[calc(100dvh-var(--site-header-height,3.75rem))] flex-col px-[clamp(1rem,4vw,3rem)] py-[var(--auth-pad-y)]"
      // Opacity only: a y-rise would extend the scroll height for the length of
      // the entrance and break the "one screen, no scroll" contract.
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduced ? 0.4 : 0.7, ease: EASE }}
    >
      <div className="mx-auto grid min-h-0 w-full max-w-[1120px] flex-1 items-stretch gap-[clamp(1rem,3vw,2.5rem)] min-[900px]:grid-cols-2">
        <AuthStage />

        <div className="flex min-h-0 flex-col justify-center">
          <div
            data-testid="auth-card"
            className="mx-auto flex w-full max-w-[400px] flex-col gap-[var(--auth-card-gap)] rounded-[var(--card-radius)] border border-[var(--hairline)] bg-[var(--surface-1)] p-[var(--auth-card-pad)] [box-shadow:var(--inner-highlight)]"
          >
            <header className="flex flex-col gap-[var(--auth-header-gap)]">
              <span className="lux-eyebrow text-[var(--lime)]">Account</span>
              <h1 className="lux-display text-[clamp(1.375rem,3.6vh,1.75rem)] leading-[1.05] text-[var(--ivory)]">
                {copy.title}
              </h1>
              <p className="text-[14px] leading-[1.6] text-[var(--muted)]">{copy.description}</p>
            </header>

            <AuthForm mode={mode} next={next} />

            <div className="flex items-center gap-3" role="separator" aria-label="Or continue with">
              <span className="h-px flex-1 bg-[var(--hairline)]" aria-hidden />
              <span className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">or</span>
              <span className="h-px flex-1 bg-[var(--hairline)]" aria-hidden />
            </div>
            <GoogleButton />

            <p className="text-center text-[13px] text-[var(--muted)]">
              {copy.prompt}{" "}
              {/* A plain anchor, deliberately not `next/link`: a soft navigation
                  renders the target page from the flight payload before its JS
                  hydrates, and a submit that lands in that window does nothing at
                  all. A document load always yields an interactive page. */}
              <a
                href={otherHref}
                className="text-[var(--ivory)] underline underline-offset-2 hover:text-[var(--lime)]"
              >
                {copy.otherLabel}
              </a>
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
