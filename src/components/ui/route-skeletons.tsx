import { ProductCardSkeleton } from "@/components/ui/section-skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { PageShell } from "@/components/ui/page-shell";
import { PageHeaderSkeleton } from "@/components/ui/page-header-skeleton";
import { cn } from "@/lib/utils";

/**
 * Route-level skeletons — one per page, mirroring that page's real layout so a
 * navigation never jumps when the route resolves (DESIGN.md rule 12: every
 * screen ships with loading states).
 *
 * Two layers per page: a `*BodySkeleton` that the screen itself can render
 * around its own header (`/studio`, `/account` show their header while their
 * client store hydrates), and a `*PageSkeleton` that the route's `loading.tsx`
 * renders, which owns the header too.
 *
 * Deliberately built from raw `Skeleton` blocks rather than `SectionSkeletons`,
 * so each skeleton can carry exactly one `role="status"` region and match the
 * real card geometry instead of a near-miss.
 */

/* -------------------------------------------------------------------- shop */

/** Shop body: count line, toolbar, then the archive grid (2 → 4 columns). */
export function ShopBodySkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col gap-5", className)}>
      <Skeleton className="h-5 w-56 rounded-full" />
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-11 w-64 rounded-xl" />
        <Skeleton className="hidden h-11 w-52 rounded-xl md:block" />
      </div>
      <ul className="product-grid" aria-label="Loading products">
        {Array.from({ length: 4 }, (_, i) => (
          <li key={i}><ProductCardSkeleton /></li>
        ))}
      </ul>
    </div>
  );
}

export function ShopPageSkeleton() {
  return (
    <PageShell aria-label="Loading shop" className="lux shop-catalog pt-5 md:pt-10">
      <Skeleton className="h-11 w-44 rounded-xl md:h-13 md:w-64" />
      <div className="mt-1" role="status" aria-label="Loading shop">
        <ShopBodySkeleton />
      </div>
    </PageShell>
  );
}

/* ------------------------------------------------------------------ studio */

/**
 * Stage + sidebar, then the suggestions rail — the shape of `/products/[id]`.
 * Shared with `studio-screen.tsx`, which renders it while its configurator
 * store hydrates.
 */
export function StageWithSidebarSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col gap-8", className)}>
      <div className="flex h-dvh flex-col gap-1" data-workspace-loading>
        <Skeleton className="h-12 lg:h-14" />
        <div className="flex min-h-0 flex-1 flex-col gap-1 landscape:flex-row min-[760px]:flex-row">
          <Skeleton className="order-2 h-14 landscape:order-first landscape:h-full landscape:w-[68px] min-[760px]:order-first min-[760px]:h-full min-[760px]:w-[68px]" />
          <Skeleton className="flex-1" />
          <Skeleton className="hidden w-[clamp(19rem,28vw,23rem)] lg:[@media(min-height:580px)]:block" />
        </div>
        <Skeleton className="h-14 lg:h-16" />
      </div>
      <Skeleton className="h-32 w-full rounded-[var(--card-radius)]" />
      <Skeleton className="h-40 w-full rounded-[var(--card-radius)]" />
      <div className="flex flex-col gap-6">
        <Skeleton className="h-3 w-32 rounded-full" />
        <ul className="flex gap-4 overflow-hidden" aria-label="Loading suggestions">
          {Array.from({ length: 4 }, (_, i) => (
            <li key={i} className="w-[200px] shrink-0 sm:w-[220px] lg:w-[232px]">
              <ProductCardSkeleton />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function StudioHubPageSkeleton() {
  return (
    <PageShell aria-label="Loading studio" className="lux flex flex-col gap-6 md:gap-8">
      <PageHeaderSkeleton />
      <div role="status" aria-label="Loading studio" className="grid items-start gap-8 lg:grid-cols-[1.7fr_1fr] lg:gap-12">
        <ul className="divide-y divide-border">
          {Array.from({ length: 4 }, (_, i) => (
            <li key={i} className="flex items-center gap-3 py-3 sm:py-4">
              <Skeleton className="size-[clamp(4rem,19vw,6rem)] rounded-xl" />
              <Skeleton className="h-12 w-1/2 rounded-xl" />
            </li>
          ))}
        </ul>
        <Skeleton className="h-72 rounded-xl" />
      </div>
    </PageShell>
  );
}

/**
 * `/products/[id]` — the stage route, in the narrow container that route uses
 * (no `PageShell`: this page renders inside the root layout's `<main>`).
 */
export function StudioProductPageSkeleton() {
  return (
    <div className="w-full">
      <div role="status" aria-label="Loading studio">
        <StageWithSidebarSkeleton />
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- designs */

/** Designs body: toolbar row, then the saved-design grid (1 → 2 → 3 columns). */
export function DesignsBodySkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col gap-6", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-11 w-64 rounded-full" />
        <Skeleton className="h-11 w-32 rounded-full" />
      </div>
      <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading designs">
        {Array.from({ length: 6 }, (_, i) => (
          <li
            key={i}
            className="flex flex-col gap-4 rounded-[var(--card-radius)] border border-[var(--hairline)] bg-[var(--surface-1)] p-6 [box-shadow:var(--inner-highlight)]"
          >
            <Skeleton className="aspect-[4/3] w-full rounded-[var(--inner-radius)]" />
            <Skeleton className="h-5 w-1/2 rounded-full" />
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-4 w-12 rounded-full" />
            </div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                <Skeleton className="size-4 rounded-full" />
                <Skeleton className="size-4 rounded-full" />
                <Skeleton className="size-4 rounded-full" />
              </div>
              <Skeleton className="h-3 w-14 rounded-full" />
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-11 flex-1 rounded-full" />
              <Skeleton className="h-11 flex-1 rounded-full" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DesignsPageSkeleton() {
  return (
    <PageShell aria-label="Loading designs" className="lux">
      <PageHeaderSkeleton />
      <div className="mt-12" role="status" aria-label="Loading designs">
        <DesignsBodySkeleton />
      </div>
    </PageShell>
  );
}

/* ----------------------------------------------------------------- account */

/** Chip row + the panel card. Also used by `/account` while its store hydrates. */
export function AccountBodySkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col gap-6 min-[760px]:flex-row lg:items-start lg:gap-10", className)}>
      <div className="flex gap-1 overflow-hidden lg:w-56 lg:shrink-0 lg:flex-col">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-9 w-28 shrink-0 rounded-full lg:w-full" />
        ))}
      </div>
      <Skeleton className="min-h-[26rem] flex-1 rounded-[var(--card-radius)]" />
    </div>
  );
}

export function AccountPageSkeleton() {
  return (
    <PageShell aria-label="Loading account" className="lux flex flex-col gap-10">
      <PageHeaderSkeleton />
      <div role="status" aria-label="Loading account">
        <AccountBodySkeleton />
      </div>
    </PageShell>
  );
}

/* ------------------------------------------------------------------ orders */

/** Orders body: status/search toolbar, then three history cards. */
export function OrdersBodySkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col gap-5", className)}>
      <div className="flex flex-col gap-3 min-[760px]:flex-row lg:items-center lg:justify-between">
        <Skeleton className="h-11 w-64 rounded-full" />
        <Skeleton className="h-11 w-full rounded-full lg:w-[19rem]" />
      </div>
      <ul className="flex flex-col gap-4" aria-label="Loading orders">
        {Array.from({ length: 3 }, (_, i) => (
          <li
            key={i}
            className="flex flex-col gap-5 rounded-[var(--card-radius)] border border-[var(--hairline)] bg-[var(--surface-1)] p-5 [box-shadow:var(--inner-highlight)] sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-2">
                <Skeleton className="h-4 w-24 rounded-full" />
                <Skeleton className="h-3 w-36 rounded-full" />
              </div>
              <Skeleton className="h-6 w-16 rounded-full" />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                {Array.from({ length: 3 }, (_, thumb) => (
                  <Skeleton key={thumb} className="size-14 rounded-[12px]" />
                ))}
              </div>
              <div className="flex flex-col items-end gap-2">
                <Skeleton className="h-3 w-16 rounded-full" />
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
            </div>
            <div className="flex items-center gap-2 border-t border-[var(--hairline)] pt-4">
              <Skeleton className="h-11 w-28 rounded-full" />
              <Skeleton className="h-11 w-28 rounded-full" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function OrdersPageSkeleton() {
  return (
    <PageShell aria-label="Loading orders" className="lux flex flex-col gap-10">
      <PageHeaderSkeleton />
      <div role="status" aria-label="Loading orders">
        <OrdersBodySkeleton />
      </div>
    </PageShell>
  );
}
