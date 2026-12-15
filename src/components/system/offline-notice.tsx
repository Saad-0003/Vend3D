"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, RotateCw, WifiOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { reconnectDelay } from "@/lib/offline/backoff";
import { checkConnectivity } from "@/lib/offline/connectivity";
import { describeCartChanges, revalidateCart } from "@/lib/offline/revalidation";
import { useCatalogStore } from "@/stores/catalog-store";
import { useCartStore } from "@/stores/cart-store";
import { useOfflineStore } from "@/stores/offline-store";

/**
 * Slim, non-blocking connection banner. Appears at the bottom on mobile and
 * the top on desktop; the page underneath stays interactive. Recovery never
 * reloads: it probes the health endpoint, then revalidates cart and flushes
 * queued mutations before re-enabling checkout.
 */
type Notice =
  { kind: "back-online" } | { kind: "still-offline" } | { kind: "cart-changed"; message: string };

const GREEN_MS = 2_000;
const STILL_MS = 2_000;
const CHANGED_MS = 4_000;

export function OfflineNotice() {
  const status = useOfflineStore((s) => s.status);
  const setStatus = useOfflineStore((s) => s.setStatus);
  const [notice, setNotice] = useState<Notice | null>(null);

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
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setStatus("offline");
      scheduleBackoff();
    }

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

  if (status === "online") {
    if (notice?.kind === "back-online") {
      return (
        <div
          className="offline-banner lux fixed inset-x-0 bottom-4 z-90 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-950/80 px-4 py-2.5 text-[13px] text-emerald-300 shadow-[var(--soft-shadow)] sm:top-4 sm:bottom-auto"
          role="status"
          aria-live="polite"
        >
          <Check className="size-4" strokeWidth={1.75} aria-hidden />
          Back online
        </div>
      );
    }
    if (notice?.kind === "cart-changed") {
      return (
        <div
          className="offline-banner lux fixed inset-x-0 bottom-4 z-90 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-2 rounded-full border border-[var(--hairline-strong)] bg-[var(--surface-1)] px-4 py-2.5 text-[13px] text-[var(--brass)] shadow-[var(--soft-shadow)] sm:top-4 sm:bottom-auto"
          role="status"
          aria-live="polite"
        >
          <WifiOff className="size-4" strokeWidth={1.5} aria-hidden />
          <span>{notice.message}</span>
        </div>
      );
    }
    return null;
  }

  const checking = status === "checking";

  return (
    <div
      className="offline-banner lux fixed inset-x-0 bottom-4 z-90 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-3 rounded-full border border-[var(--hairline-strong)] bg-[var(--surface-1)] px-4 py-2.5 text-[13px] text-[var(--ivory)] shadow-[var(--soft-shadow)] sm:top-4 sm:bottom-auto"
      role="status"
      aria-live="polite"
    >
      <WifiOff className="size-4 shrink-0 text-[var(--brass)]" strokeWidth={1.5} aria-hidden />
      <span>You&apos;re offline. Changes will sync when you&apos;re back.</span>
      {notice?.kind === "still-offline" ? (
        <span className="shrink-0 text-[var(--brass)]">Still offline</span>
      ) : null}
      <Button
        type="button"
        onClick={retry}
        disabled={checking}
        variant="outline"
        className="h-7 shrink-0 rounded-full px-3 text-[12px] ring-1 ring-[var(--hairline-strong)] hover:bg-[var(--surface-2)] disabled:opacity-70"
      >
        {checking ? (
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
    </div>
  );
}
