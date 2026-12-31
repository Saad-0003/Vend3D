"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowLeftRight, Check, Columns2 } from "lucide-react";

import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { digitsOnly } from "@/lib/payment/card";
import { cn } from "@/lib/utils";

const finishes = ["Black", "Gold"] as const;
type Finish = (typeof finishes)[number];
type FaceValues = { number: string; name: string; expiry: string };

function displayNumber(raw: string) {
  const digits = digitsOnly(raw);
  return Array.from({ length: 4 }, (_, i) => digits.slice(i * 4, i * 4 + 4).padEnd(4, "•")).join(" ");
}

// Both faces share one image request. The two crops match the metal edges
// in each 2172 × 724 print sheet. All variable text stays in the browser.
function Artwork({ finish, back = false }: { finish: Finish; back?: boolean }) {
  return (
    <Image
      alt=""
      src={finish === "Black" ? "/images/obsidian-black.png" : "/images/obsidian-gold.png"}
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

function ObsidianCard({ finish, flipped, number, name, expiry }: FaceValues & {
  finish: Finish;
  flipped: boolean;
}) {
  const face = "absolute inset-0 isolate overflow-hidden rounded-[5.3%/9%] [backface-visibility:hidden]";
  return (
    <div aria-hidden className="w-full [container-type:inline-size] [perspective:1200px]">
      <div className={cn(
        "relative aspect-[1.67] [transform-style:preserve-3d] motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out",
        flipped && "[transform:rotateY(180deg)]",
        finish === "Black"
          ? "text-[#f5f4f2] [text-shadow:0_1px_2px_#000]"
          : "text-[#1c140b] [text-shadow:0_1px_2px_#ffe5b8]",
      )}>
        <div className={face}>
          <Artwork finish={finish} />
          <p className="lux-mono absolute top-[55%] left-[7.8%] text-[5.8cqw] leading-none font-medium tracking-[0.095em] whitespace-pre">
            {displayNumber(number)}
          </p>
          <div className="absolute inset-x-[7.8%] bottom-[10%] flex items-end justify-between gap-[6%] text-[3.5cqw] leading-tight font-semibold tracking-[0.09em] uppercase">
            <span className="truncate">{name.trim() || "Your name"}</span>
            <span className="lux-mono shrink-0">{expiry || "MM/YY"}</span>
          </div>
        </div>
        <div className={cn(face, "[transform:rotateY(180deg)]")}>
          <Artwork finish={finish} back />
          <span className="absolute top-[48.8%] right-[6.4%] -translate-y-1/2 text-[3.2cqw] leading-none tracking-[0.1em]">•••</span>
        </div>
      </div>
    </div>
  );
}

const control = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-sm font-medium text-[var(--muted)] hover:text-[var(--ivory)]";

function CompareCards({ selected, onSelect }: { selected: Finish; onSelect: (finish: Finish) => void }) {
  const [back, setBack] = useState(false);
  return (
    <Dialog>
      <DialogTrigger className={control}>
        <Columns2 className="size-4" aria-hidden /> Compare
      </DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        className="lux gap-5 bg-[var(--surface-1)] text-[var(--ivory)] sm:max-w-[min(1120px,94vw)] sm:gap-7 sm:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-x-4 pr-7">
          <DialogTitle className="lux-display text-3xl sm:text-4xl">Obsidian finishes</DialogTitle>
          <button type="button" className={control} onClick={() => setBack(!back)}>
            <ArrowLeftRight className="size-4" aria-hidden />
            {back ? "Show fronts" : "Show backs"}
          </button>
        </div>
        <div className="grid gap-5 md:grid-cols-2 md:gap-8">
          {finishes.map((finish) => (
            <DialogClose key={finish} asChild>
              <button
                type="button"
                aria-label={`Use Obsidian ${finish}`}
                aria-pressed={selected === finish}
                onClick={() => onSelect(finish)}
                className="group min-w-0 rounded-xl"
              >
                <ObsidianCard finish={finish} flipped={back} number="" name="Ayesha Khan" expiry="12/30" />
                <span className="mt-3 flex items-center justify-between text-base font-medium">
                  Obsidian {finish}
                  <span className="flex items-center gap-1 text-sm text-[var(--muted)] group-hover:text-[var(--ivory)]">
                    {selected === finish ? <><Check aria-hidden className="size-4 text-[var(--lime)]" /> Selected</> : "Select"}
                  </span>
                </span>
              </button>
            </DialogClose>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function DemoCardPreview({ flipped, onFlip, ...fields }: FaceValues & {
  flipped: boolean;
  onFlip: () => void;
}) {
  const [finish, setFinish] = useState<Finish>("Black");
  return (
    <div className="grid min-w-0 gap-2">
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <div role="group" aria-label="Obsidian finish" className="flex gap-1">
          {finishes.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === finish}
              className={cn(control, "aria-pressed:bg-[var(--surface-3)] aria-pressed:text-[var(--ivory)]")}
              onClick={() => setFinish(option)}
            >
              <span aria-hidden className={cn("size-3 rounded-full ring-1 ring-white/30", option === "Black" ? "bg-black" : "bg-[#e0bb82]")} />
              {option}
            </button>
          ))}
        </div>
        <CompareCards selected={finish} onSelect={setFinish} />
      </div>
      <button
        type="button"
        aria-label={`Flip card to ${flipped ? "front" : "back"} of Obsidian ${finish}`}
        className="group min-w-0 rounded-xl"
        onClick={onFlip}
      >
        <ObsidianCard {...fields} finish={finish} flipped={flipped} />
        <span className={cn(control, "group-hover:text-[var(--ivory)]")}>
          <ArrowLeftRight className="size-4" aria-hidden /> Flip card
        </span>
      </button>
    </div>
  );
}
