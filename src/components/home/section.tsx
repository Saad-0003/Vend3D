import { cn } from "@/lib/utils";

/**
 * Shared vertical rhythm wrapper for redesigned home sections.
 * `band` toggles the surface-1 treatment so the page alternates
 * between ink and surface-1.
 */
export function Section({
  id,
  band = false,
  className,
  children,
}: {
  id?: string;
  band?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className={cn(
        "relative w-full",
        band && "bg-[var(--surface-1)]",
        "py-10 sm:py-14 lg:py-20",
        className,
      )}
    >
      <div className="relative mx-auto w-full max-w-[1280px] px-4 sm:px-6 md:px-10">{children}</div>
    </section>
  );
}

