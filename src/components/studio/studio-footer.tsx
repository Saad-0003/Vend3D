"use client";

import { useState } from "react";
import { Minus, Plus, Bookmark } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ShimmerButton } from "@/components/ui/shimmer-button";
import { formatCents } from "@/lib/format";

export const QTY_MIN = 1;
export const QTY_MAX = 10;

export function StudioFooter({
  editing,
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
  editing?: boolean;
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
      className="flex flex-wrap items-center justify-between gap-x-1 bg-[var(--surface-1)] px-1 min-[350px]:px-2 py-1 sm:gap-x-4 sm:px-5 lg:py-2"
    >
          <span className="sr-only">{name} · {description}</span>
          <div className="flex flex-col gap-1">
            <span
              className="lux-mono lux-tabular flex items-baseline text-sm sm:text-xl text-[var(--ivory)]"
              aria-live="polite"
              aria-label={`Total ${formatCents(totalCents)}`}
            >
              <span key={totalCents} className="price-change">{formatCents(totalCents)}</span>
            </span>
          </div>

          <div className="flex items-center sm:gap-2" role="group" aria-label="Quantity">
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
              className="lux-mono lux-tabular w-4 sm:w-8 text-center text-[15px] text-[var(--ivory)]"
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

          <div className="ml-auto flex items-center gap-1 sm:gap-3">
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
              className="h-11 px-1 text-[13px] min-[350px]:px-2 min-[350px]:text-sm sm:px-5 sm:text-[15px] font-medium text-[var(--ink)]"
            >
              {editing ? "Update cart" : "Add to cart"}
            </ShimmerButton>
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
          className="size-11 rounded-full px-0 sm:w-auto sm:px-6 text-[15px] text-[var(--ivory)] ring-1 ring-[var(--hairline-strong)] hover:bg-[var(--surface-2)]"
        >
          <Bookmark size={18} aria-hidden /><span className="max-sm:sr-only">Save design</span>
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
