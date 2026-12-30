import Link from "next/link";

import { Button } from "@/components/ui/button";

export function CartEmpty({ onBrowse }: { onBrowse?: () => void }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
      <div className="my-auto flex flex-col items-center px-2 py-6 text-center [@media(max-height:480px)]:py-1">
        <svg
          viewBox="0 0 120 104"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="mb-5 w-28 text-[var(--ivory)] [@media(max-height:480px)]:mb-2 [@media(max-height:480px)]:w-14"
        >
          <path d="M60 14V5m-14 14-6-7m34 7 6-7" stroke="var(--lime)" />
          <path d="m24 44 36-16 36 16-36 17Z" fill="var(--ink)" />
          <path d="M60 28v33" stroke="var(--hairline-strong)" />
          <path d="M24 44v37l36 17 36-17V44L60 61Z" fill="var(--surface-2)" />
          <path d="M60 61v37" />
          <path d="M24 44 11 57l36 17 13-13Z" fill="var(--surface-1)" />
          <path d="m60 61 13 13 36-17-13-13Z" stroke="var(--lime)" fill="var(--lime)" />
        </svg>
        <h2 className="lux-display text-[30px] leading-tight text-[var(--ivory)]">
          Your cart is empty.
        </h2>
        <p className="mt-2 max-w-[28ch] text-sm leading-relaxed text-[var(--muted)]">
          Choose a product in the shop and customize it in Studio.
        </p>
        <Button
          asChild
          className="mt-6 h-11 rounded-full bg-[var(--ivory)] px-6 text-[var(--ink)] hover:bg-[var(--ivory)]/90 [@media(max-height:480px)]:mt-3"
        >
          <Link href="/shop" onClick={onBrowse}>Browse the shop</Link>
        </Button>
      </div>
    </div>
  );
}
