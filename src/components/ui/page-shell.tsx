"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

import { cn } from "@/lib/utils";

export function PageShell({
  children,
  className,
  id,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
}) {
  const reduced = useReducedMotion();

  return (
    <motion.main
      id={id}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      className={cn("mx-auto w-full max-w-[1280px] px-4 sm:px-6 md:px-12 py-12 md:py-20", className)}
      // `initial` must NOT branch on the reduced-motion preference. `useReducedMotion`
      // reads matchMedia synchronously, so a reduced-motion client hydrates with a
      // different style than the server rendered, React drops this subtree, and every
      // link inside the shell silently stops responding to clicks. The preference
      // belongs in the transition duration, where server and client agree.
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0 : 0.22, ease: "easeOut" }}
    >
      {children}
    </motion.main>
  );
}
