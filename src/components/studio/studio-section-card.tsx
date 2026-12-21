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
        "flex flex-col gap-5 rounded-[var(--card-radius)] border border-[var(--hairline)] bg-[var(--surface-1)] p-4 sm:p-6 [box-shadow:var(--inner-highlight)]",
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
