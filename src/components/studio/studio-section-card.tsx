"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";

import { sectionAnchor, type SectionId } from "@/components/studio/section-types";
import { cn } from "@/lib/utils";

/** The landing-page card: large radius, hairline border, inner highlight, blur-fade reveal. */
export function SectionCard({
  id,
  icon,
  title,
  description,
  reduced,
  className,
  children,
}: {
  id: SectionId;
  icon: ReactNode;
  title: string;
  description: string;
  reduced: boolean;
  className?: string;
  children: ReactNode;
}) {
  const anchor = sectionAnchor(id);
  return (
    <motion.section
      id={anchor}
      data-section={id}
      aria-labelledby={`${anchor}-title`}
      initial={false}
      animate={{ opacity: 1 }}
      transition={{ duration: reduced ? 0 : 0.2 }}
      className={cn(
        "flex shrink-0 scroll-mt-[calc(68px+clamp(200px,35svh,380px))] flex-col gap-3 px-3 py-5 lg:scroll-mt-0 lg:px-6",
        className,
      )}
    >
      <header className="flex items-start gap-3">
        <span className="mt-0.5 shrink-0 text-[var(--lime)]">{icon}</span>
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id={`${anchor}-title`} className="lux-display text-[24px] text-[var(--ivory)]">
            {title}
          </h2>
          <p className={cn("text-sm leading-relaxed text-[var(--muted)]", id === "colour" && "max-lg:sr-only")}>{description}</p>
        </div>
      </header>
      {children}
    </motion.section>
  );
}
