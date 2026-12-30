"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ShimmerButton } from "@/components/ui/shimmer-button";
import { formatCents } from "@/lib/format";

export const QTY_MIN = 1;
export const QTY_MAX = 10;

/**
 * The purchase bar under the stage and customization panel: product line, price,
 * quantity, save design and add to cart. Price and quantity come in as values;
 * this component never computes money. On mobile it sticks to the viewport bottom.
 */
export function StudioFooter({
  name,
  description,
  quantity,
  totalCents,
  onQuantity,
  onAddToCart,
  onSaveDesign,
  saveOpen,
  onSaveOpenChange,
}: {
  name: string;
  description: string;
  quantity: number;
  totalCents: number;
  onQuantity: (qty: number) => void;
  onAddToCart: () => void;
  onSaveDesign: (name: string) => void;
  /** Controlled by the studio screen so the leave guard can open the save form. */
  saveOpen?: boolean;
  onSaveOpenChange?: (open: boolean) => void;
}) {
  return (
    <div
      id="studio-purchase"
      className="rounded-[var(--card-radius)] border border-[var(--hairline)] bg-[var(--surface-1)] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] [box-shadow:var(--inner-highlight)] max-lg:sticky max-lg:bottom-0 max-lg:z-30 sm:p-4 lg:shrink-0 lg:rounded-none lg:border-x-0 lg:border-b-0 lg:border-t lg:bg-[var(--surface-2)]"
    >
      <div className="flex flex-col gap-2">
        <div className="sr-only">
          <h1 className="lux-display text-[22px] leading-[1.1] text-[var(--ivory)]">{name}</h1>
          <p className="text-[14px] leading-[1.5] text-[var(--muted)]">{description}</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-col gap-1">
            <span
              className="lux-mono lux-tabular flex items-baseline text-[20px] text-[var(--ivory)]"
              aria-live="polite"
              aria-label={`Total ${formatCents(totalCents)}`}
            >
              <span key={totalCents} className="price-change">{formatCents(totalCents)}</span>
            </span>
          </div>

          <div className="flex items-center gap-2" role="group" aria-label="Quantity">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Decrease quantity"
              disabled={quantity <= QTY_MIN}
              onClick={() => onQuantity(quantity - 1)}
              className="size-11 rounded-full"
            >
              <Minus className="size-4" strokeWidth={1.5} />
            </Button>
            <span
              className="lux-mono lux-tabular w-8 text-center text-[15px] text-[var(--ivory)]"
              aria-live="polite"
            >
              {quantity}
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Increase quantity"
              disabled={quantity >= QTY_MAX}
              onClick={() => onQuantity(quantity + 1)}
              className="size-11 rounded-full"
            >
              <Plus className="size-4" strokeWidth={1.5} />
            </Button>
          </div>

          <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end sm:gap-3">
            <SaveDesignButton
              onSave={onSaveDesign}
              open={saveOpen}
              onOpenChange={onSaveOpenChange}
            />
            <ShimmerButton
              onClick={onAddToCart}
              shimmerColor="#0a0a0b"
              shimmerDuration="4s"
              background="#c6f135"
              borderRadius="999px"
              className="h-11 px-4 sm:px-5 text-[15px] font-medium text-[var(--ink)]"
            >
              Add to cart
            </ShimmerButton>
          </div>
        </div>
      </div>
    </div>
  );
}

function SaveDesignButton({
  onSave,
  open: controlledOpen,
  onOpenChange,
}: {
  onSave: (name: string) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = controlledOpen ?? uncontrolledOpen;
  const setOpen = onOpenChange ?? setUncontrolledOpen;
  const [name, setName] = useState("");

  function submit() {
    const trimmed = name.trim().slice(0, 50) || "Untitled design";
    onSave(trimmed);
    setName("");
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className="h-11 rounded-full px-4 sm:px-6 text-[15px] text-[var(--ivory)] ring-1 ring-[var(--hairline-strong)] hover:bg-[var(--surface-2)]"
        >
          Save design
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="lux flex w-72 flex-col gap-3 rounded-[var(--inner-radius)] bg-[var(--surface-2)] p-4"
      >
        <label
          htmlFor="design-name"
          className="lux-mono text-[11px] tracking-[0.16em] text-[var(--muted)] uppercase"
        >
          Design name
        </label>
        <Input
          id="design-name"
          value={name}
          maxLength={50}
          placeholder="My design"
          autoFocus
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
          className="h-11 rounded-full bg-[var(--surface-3)] px-4 text-[var(--ivory)]"
        />
        <Button
          type="button"
          onClick={submit}
          className="h-11 rounded-full bg-[var(--ivory)] text-[var(--ink)] hover:bg-[var(--ivory)]/90"
        >
          Save
        </Button>
      </PopoverContent>
    </Popover>
  );
}
