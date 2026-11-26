"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { useAuthGate } from "@/components/auth/auth-gate";

/**
 * Direct visits to `/checkout` open the shared auth modal over the page. The
 * checkout stays mounted behind it, so signing in continues in place; dismiss
 * the modal and the shopper goes back to the cart (no charge, cart untouched).
 */
export function CheckoutGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { requireAuth } = useAuthGate();

  useEffect(() => {
    requireAuth(() => {}, () => router.replace("/cart"));
  }, [requireAuth, router]);

  return <>{children}</>;
}
