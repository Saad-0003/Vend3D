"use client";

import Image from "next/image";
import { ArrowLeftRight } from "lucide-react";

import { digitsOnly } from "@/lib/payment/card";
import { cn } from "@/lib/utils";

function displayNumber(raw: string) {
  const digits = digitsOnly(raw);
  return Array.from({ length: 4 }, (_, i) => digits.slice(i * 4, i * 4 + 4).padEnd(4, "•")).join(" ");
}

// Both crops share one print sheet. Variable text stays in the browser.
function Artwork({ back = false }: { back?: boolean }) {
  return (
    <Image
      alt=""
      src="/images/obsidian-gold.png"
      width={2172}
      height={724}
      sizes="(max-width: 560px) 200vw, 1100px"
      className={cn(
        "pointer-events-none absolute top-[-7.5%] -z-10 h-[116.8%] max-w-none select-none",
        back ? "left-[-105.8%] w-[209%]" : "left-[-3.2%] w-[209.6%]",
      )}
    />
  );
}

export function DemoCardPreview({
  number,
  name,
  expiry,
  flipped,
  onFlip,
}: {
  number: string;
  name: string;
  expiry: string;
  flipped: boolean;
  onFlip: () => void;
}) {
  const face = "absolute inset-0 isolate overflow-hidden rounded-[5.3%/9%] [backface-visibility:hidden]";
  return (
    <button
      type="button"
      aria-label={`Flip card to ${flipped ? "front" : "back"} of Obsidian Gold`}
      className="group block w-full rounded-xl"
      onClick={onFlip}
    >
      <span aria-hidden className="block w-full [container-type:inline-size] [perspective:1200px]">
        <span
          className={cn(
            "relative block aspect-[1.67] text-[#1c140b] [text-shadow:0_1px_2px_#ffe5b8] [transform-style:preserve-3d]",
            "motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out",
            flipped && "[transform:rotateY(180deg)]",
          )}
        >
          <span className={face}>
            <Artwork />
            <span className="lux-mono absolute top-[55%] left-[7.8%] text-[5.8cqw] leading-none font-medium tracking-[0.095em] whitespace-pre">
              {displayNumber(number)}
            </span>
            <span className="absolute inset-x-[7.8%] bottom-[10%] flex items-end justify-between gap-[6%] text-[3.5cqw] leading-tight font-semibold tracking-[0.09em] uppercase">
              <span className="truncate">{name.trim() || "Your name"}</span>
              <span className="lux-mono shrink-0">{expiry || "MM/YY"}</span>
            </span>
          </span>
          <span className={cn(face, "[transform:rotateY(180deg)]")}>
            <Artwork back />
            <span className="absolute top-[48.8%] right-[6.4%] -translate-y-1/2 text-[3.2cqw] leading-none tracking-[0.1em]">•••</span>
          </span>
        </span>
      </span>
      <span className="inline-flex min-h-11 items-center justify-center gap-2 text-sm font-medium text-[var(--muted)] group-hover:text-[var(--ivory)]">
        <ArrowLeftRight className="size-4" aria-hidden /> Flip card
      </span>
    </button>
  );
}
