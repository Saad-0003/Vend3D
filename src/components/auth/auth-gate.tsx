"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import dynamic from "next/dynamic";
import { GoogleButton } from "@/components/auth/google-button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuthStore } from "@/stores/auth-store";

/**
 * One gate for every signed-in-only action. `requireAuth(action, onCancel)` runs
 * the action immediately for a signed-in shopper; for a guest it opens the one
 * reusable modal and keeps the callback (which captures the chosen File, the
 * studio configuration, or the checkout intent) until sign-in succeeds.
 *
 * Radix's Dialog already provides the focus trap, focus restore, Esc/backdrop
 * dismissal and body scroll lock, so the modal adds no hand-rolled versions.
 */

const AuthForm = dynamic(() => import("@/components/auth/auth-form").then((m) => m.AuthForm), {
  loading: () => <p role="status">Loading sign-in form…</p>,
});

type Pending = { action?: () => void; onCancel?: () => void };
type Gate = {
  requireAuth: (action: () => void, onCancel?: () => void) => void;
  openAuth: (pending?: Pending) => void;
};

const AuthGateContext = createContext<Gate | null>(null);

export function AuthGateProvider({ children }: { children: ReactNode }) {
  const hydrate = useAuthStore((s) => s.hydrate);
  const [open, setOpen] = useState(false);
  const pending = useRef<Pending | null>(null);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const openAuth = useCallback((next: Pending = {}) => {
    pending.current = next;
    setOpen(true);
  }, []);

  const requireAuth = useCallback(
    (action: () => void, onCancel?: () => void) => {
      const state = useAuthStore.getState();
      if (state.user) {
        action();
        return;
      }
      const show = () => openAuth({ action, onCancel });
      if (!state.hydrated) {
        // A fast click can beat localStorage hydration: wait, then re-check.
        void state.hydrate().then(() => {
          if (useAuthStore.getState().user) action();
          else show();
        });
        return;
      }
      show();
    },
    [openAuth],
  );

  const handleSuccess = useCallback(() => {
    const next = pending.current;
    pending.current = null;
    setOpen(false);
    // Let the store commit before the resumed action reads it.
    if (next?.action) queueMicrotask(next.action);
  }, []);

  const handleOpenChange = useCallback((nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      const cancelled = pending.current?.onCancel;
      pending.current = null;
      if (cancelled) cancelled();
    }
  }, []);

  return (
    <AuthGateContext.Provider value={{ requireAuth, openAuth }}>
      {children}
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          data-auth-modal
          className="lux gap-5 rounded-[var(--card-radius)] border-[var(--hairline)] bg-[var(--surface-1)] p-6 [box-shadow:var(--inner-highlight)] sm:max-w-[400px]"
        >
          <DialogHeader className="gap-1">
            <DialogTitle className="lux-display text-[20px] text-[var(--ivory)]">
              Sign in to continue
            </DialogTitle>
            <DialogDescription className="text-[13px] text-[var(--muted)]">
              Your design stays exactly as it is. Sign in to save it to your account.
            </DialogDescription>
          </DialogHeader>

          <Tabs defaultValue="signin" className="gap-5">
            <TabsList
              variant="line"
              className="w-full justify-start gap-5 border-b border-[var(--hairline)] p-0"
            >
              <TabsTrigger value="signin" className="px-0 text-[13px]">
                Sign in
              </TabsTrigger>
              <TabsTrigger value="signup" className="px-0 text-[13px]">
                Create account
              </TabsTrigger>
            </TabsList>

            <TabsContent value="signin" className="flex flex-col gap-4">
              <AuthForm mode="signin" inModal onSuccess={handleSuccess} submitLabel="Sign in" />
            </TabsContent>
            <TabsContent value="signup" className="flex flex-col gap-4">
              <AuthForm mode="signup" inModal onSuccess={handleSuccess} submitLabel="Create account" />
            </TabsContent>

            <div className="flex items-center gap-3" role="separator" aria-label="Or continue with">
              <span className="h-px flex-1 bg-[var(--hairline)]" aria-hidden />
              <span className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">or</span>
              <span className="h-px flex-1 bg-[var(--hairline)]" aria-hidden />
            </div>
            <GoogleButton />
          </Tabs>

          <p className="text-center text-[12px] text-[var(--muted)]">
            Demo checkout — no real charge.{" "}
            <Link
              href="/login"
              className="text-[var(--ivory)] underline underline-offset-2 hover:text-[var(--lime)]"
            >
              Full page
            </Link>
          </p>
        </DialogContent>
      </Dialog>
    </AuthGateContext.Provider>
  );
}

export function useAuthGate(): Gate {
  // Outside the provider (unit tests, isolated islands) the gate is a no-op
  // pass-through; production mounts the provider in the root layout.
  return (
    useContext(AuthGateContext) ?? {
      requireAuth: (action) => action(),
      openAuth: () => {},
    }
  );
}

/** The single helper every protected action calls. */
export function useAuthAction(): Gate["requireAuth"] {
  return useAuthGate().requireAuth;
}
