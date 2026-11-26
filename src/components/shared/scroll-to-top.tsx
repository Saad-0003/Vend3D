"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Cart, checkout and order pages always open at the top. Other routes keep
 * Next's native scroll restoration (including browser Back), so this runs only
 * on the three money-path routes.
 */
export function ScrollToTop() {
  const pathname = usePathname();

  useEffect(() => {
    if (!/^\/(cart|checkout|order\/)/.test(pathname)) return;
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [pathname]);

  return null;
}
