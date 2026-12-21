"use client";

import { useLayoutEffect } from "react";

import { scrollToTop } from "@/lib/scroll";

export function ReviewsScrollReset() {
  useLayoutEffect(() => {
    scrollToTop();
  }, []);

  return null;
}
