"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, RotateCw, WifiOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { reconnectDelay } from "@/lib/offline/backoff";
import { checkConnectivity } from "@/lib/offline/connectivity";
import { describeCartChanges, revalidateCart } from "@/lib/offline/revalidation";
import { useCatalogStore } from "@/stores/catalog-store";
import { useCartStore } from "@/stores/cart-store";
import { useOfflineStore } from "@/stores/offline-store";

/**
 * Slim connection popup: bottom-centre on mobile, top on desktop. The page
 * underneath stays fully interactive. It only appears after a mid-session
 * `offline` event — a fresh load with good internet never shows it. Recovery
 * probes the server for real before checkout is enabled again.
 */
type Notice =
  { kind: "back-online" } | { kind: "still-offline" } | { kind: "cart-changed"; message: string };

const GREEN_MS = 2_000;
const STILL_MS = 2_000;
const CHANGED_MS = 4_000;
const EASE = [0.22, 1, 0.36, 1] as const;

export function OfflineNotice() {
  const status = useOfflineStore((s) => s.status);
  const setStatus = useOfflineStore((s) => s.setStatus);
  const [notice, setNotice] = useState<Notice | null>(null);
  const reduced = useReducedMotion();

  const attemptRef = useRef(0);
  const mountedRef = useRef(true);
  const backoffRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noticeRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chainedRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const verifyRef = useRef<() => void>(() => {});

  const clearBackoff = useCallback(() => {
    if (backoffRef.current !== null) {
      clearTimeout(backoffRef.current);
      backoffRef.current = null;
    }
  }, []);

  const clearNoticeTimers = useCallback(() => {
    if (noticeRef.current !== null) {
      clearTimeout(noticeRef.current);
      noticeRef.current = null;
    }
    if (chainedRef.current !== null) {
      clearTimeout(chainedRef.current);
      chainedRef.current = null;
    }
  }, []);

  const showNotice = useCallback((next: Notice, ms: number) => {
    if (noticeRef.current !== null) clearTimeout(noticeRef.current);
    setNotice(next);
    noticeRef.current = setTimeout(() => {
      noticeRef.current = null;
      if (mountedRef.current) setNotice(null);
    }, ms);
  }, []);

  const scheduleBackoff = useCallback(() => {
    clearBackoff();
    const delay = reconnectDelay(attemptRef.current);
    attemptRef.current = Math.min(attemptRef.current + 1, 3);
    backoffRef.current = setTimeout(() => {
      backoffRef.current = null;
      verifyRef.current();
    }, delay);
  }, [clearBackoff]);

  const verify = useCallback(
    async (manual: boolean) => {
      clearBackoff();
      setStatus("checking");

      const connected = await checkConnectivity();
      if (!mountedRef.current) return;

      if (!connected) {
        setStatus("offline");
        if (manual) showNotice({ kind: "still-offline" }, STILL_MS);
        scheduleBackoff();
        return;
      }

      // Connected: revalidate before checkout is enabled again.
      attemptRef.current = 0;
      await useCatalogStore.getState().hydrate();
      if (!mountedRef.current) return;

      const priceBySlug: Record<string, number> = {};
      for (const [slug, config] of Object.entries(useCatalogStore.getState().configs)) {
        priceBySlug[slug] = config.priceCents;
      }
      const { lines, changes } = revalidateCart(useCartStore.getState().lines, priceBySlug);
      if (changes.length > 0) useCartStore.setState({ lines });

      // Mirror now that status is online: this flushes every mutation made
      // while offline. `mirrorCart` clears the pending marker on success and
      // re-enqueues on failure, so the flag is not touched here.
      setStatus("online");
      void useCartStore.getState().syncToServer();

      showNotice({ kind: "back-online" }, GREEN_MS);
      if (changes.length > 0) {
        chainedRef.current = setTimeout(() => {
          chainedRef.current = null;
          if (mountedRef.current) {
            showNotice({ kind: "cart-changed", message: describeCartChanges(changes) }, CHANGED_MS);
          }
        }, GREEN_MS);
      }
    },
    [clearBackoff, scheduleBackoff, setStatus, showNotice],
  );

  // The backoff timer holds a ref so the callback always uses the latest verify.
  verifyRef.current = () => void verify(false);

  useEffect(() => {
    mountedRef.current = true;
    // Deliberately no initial navigator.onLine check: a fresh load is online.
    // Only an actual connection drop mid-session opens the popup.
    const onOffline = () => {
      clearNoticeTimers();
      setNotice(null);
      setStatus("offline");
      attemptRef.current = 0;
      scheduleBackoff();
    };
    const onOnline = () => {
      clearNoticeTimers();
      setNotice(null);
      attemptRef.current = 0;
      clearBackoff();
      verifyRef.current();
    };

    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      mountedRef.current = false;
      clearBackoff();
      clearNoticeTimers();
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, [clearBackoff, clearNoticeTimers, scheduleBackoff, setStatus]);

  function retry() {
    clearNoticeTimers();
    setNotice(null);
    void verify(true);
  }

  const isGreen = status === "online" && notice?.kind === "back-online";
  const isChange = status === "online" && notice?.kind === "cart-changed";
  const visible = status !== "online" || isGreen || isChange;
  const tone = isGreen
    ? "border-emerald-500/30 bg-emerald-950/80 text-emerald-300"
    : isChange
      ? "border-[var(--hairline-strong)] bg-[var(--surface-1)] text-[var(--brass)]"
      : "border-[var(--hairline-strong)] bg-[var(--surface-1)] text-[var(--ivory)]";
  // Offline and checking share one key so the Checking... label swaps in place
  // instead of cross-fading two popups on top of each other.
  const popupKey = isGreen ? "back-online" : isChange ? "cart-changed" : "offline";
  const animation = reduced
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
        transition: { duration: 0.12 },
      }
    : {
        initial: { opacity: 0, scale: 0.94, y: -12 },
        animate: { opacity: 1, scale: 1, y: 0 },
        exit: { opacity: 0, scale: 0.96, y: -8 },
        transition: { duration: 0.28, ease: EASE },
      };

  return (
    <AnimatePresence mode="wait">
      {visible ? (
        <motion.div
          key={popupKey}
          {...animation}
          className={`offline-banner lux fixed inset-x-0 bottom-4 z-90 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-3 rounded-full border px-4 py-2.5 text-[13px] shadow-[var(--soft-shadow)] sm:top-4 sm:bottom-auto ${tone}`}
          role="status"
          aria-live="polite"
        >
          {isGreen ? (
            <>
              <Check className="size-4" strokeWidth={1.75} aria-hidden />
              Back online
            </>
          ) : isChange && notice?.kind === "cart-changed" ? (
            <>
              <WifiOff className="size-4" strokeWidth={1.5} aria-hidden />
              <span>{notice.message}</span>
            </>
          ) : (
            <>
              <WifiOff
                className="size-4 shrink-0 text-[var(--brass)]"
                strokeWidth={1.5}
                aria-hidden
              />
              <span>You&apos;re offline. Changes will sync when you&apos;re back.</span>
              {notice?.kind === "still-offline" ? (
                <span className="shrink-0 text-[var(--brass)]">Still offline</span>
              ) : null}
              <Button
                type="button"
                onClick={retry}
                disabled={status === "checking"}
                variant="outline"
                className="h-7 shrink-0 rounded-full px-3 text-[12px] ring-1 ring-[var(--hairline-strong)] hover:bg-[var(--surface-2)] disabled:opacity-70"
              >
                {status === "checking" ? (
                  <>
                    <span
                      className="size-3 animate-spin rounded-full border-2 border-[var(--hairline-strong)] border-t-[var(--ivory)] motion-reduce:animate-none"
                      aria-hidden
                    />
                    Checking...
                  </>
                ) : (
                  <>
                    <RotateCw className="size-3.5" strokeWidth={1.75} aria-hidden />
                    Try again
                  </>
                )}
              </Button>
            </>
          )}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
