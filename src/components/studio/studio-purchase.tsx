"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUp, Bookmark, Minus, Plus, ShoppingCart } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatCents } from "@/lib/format";

export const QTY_MIN = 1;
export const QTY_MAX = 10;

export function StudioPurchase({
  editing,
  name,
  quantity,
  totalCents,
  onQuantity,
  onAddToCart,
  onSaveDesign,
  saveOpen,
  onSaveOpenChange,
}: {
  name: string;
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
    <section
      id="studio-purchase"
      aria-labelledby="studio-product"
      tabIndex={-1}
      className="flex scroll-mt-6 flex-col gap-4 border-b border-[var(--hairline)] pb-8"
    >
      <div className="flex items-center justify-between gap-3 text-sm text-[var(--muted)]">
        <a
          className="inline-flex min-h-11 items-center gap-2 hover:text-[var(--ivory)]"
          href="#studio-editor"
        >
          <ArrowUp size={16} aria-hidden />
          Back to editing
        </a>
        <Link
          href="/cart"
          className="inline-flex min-h-11 items-center gap-2 hover:text-[var(--ivory)]"
        >
          <ShoppingCart size={17} aria-hidden />
          View cart
        </Link>
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <h2
          id="studio-product"
          className="w-full text-2xl font-medium tracking-tight [overflow-wrap:anywhere] lg:w-auto lg:flex-1 lg:text-3xl"
        >
          {name}
        </h2>
        <output
          className="lux-tabular mr-auto text-xl font-medium text-[var(--ivory)] lg:text-2xl"
          aria-live="polite"
          aria-label="Total"
        >
          <span key={totalCents} className="price-change">
            {formatCents(totalCents)}
          </span>
        </output>

        <div
          className="border-border flex items-center rounded-full border sm:gap-2"
          role="group"
          aria-label="Quantity"
        >
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Decrease quantity"
            disabled={quantity <= QTY_MIN}
            onClick={() => onQuantity(quantity - 1)}
            className="rounded-full"
          >
            <Minus className="size-4" strokeWidth={1.5} aria-hidden />
          </Button>
          <span
            className="lux-mono lux-tabular w-4 text-center text-[15px] text-[var(--ivory)] sm:w-8"
            aria-live="polite"
          >
            {quantity}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Increase quantity"
            disabled={quantity >= QTY_MAX}
            onClick={() => onQuantity(quantity + 1)}
            className="rounded-full"
          >
            <Plus className="size-4" strokeWidth={1.5} aria-hidden />
          </Button>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto sm:gap-3">
          <SaveDesignButton onSave={onSaveDesign} open={saveOpen} onOpenChange={onSaveOpenChange} />
          <Button
            onClick={onAddToCart}
            className="bg-signal text-on-signal hover:bg-signal/90 flex-1 rounded-full px-4 sm:flex-none sm:px-6"
          >
            <ShoppingCart size={17} aria-hidden />
            {editing ? "Update cart" : "Add to cart"}
          </Button>
        </div>
      </div>
    </section>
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
          aria-label="Save design"
          className="rounded-full border-[var(--hairline-strong)] px-3 text-[var(--ivory)] hover:bg-[var(--surface-2)] sm:px-4"
        >
          <Bookmark size={17} aria-hidden />
          <span>
            Save<span className="hidden min-[375px]:inline"> design</span>
          </span>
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
          name="design-name"
          autoComplete="off"
          value={name}
          maxLength={50}
          placeholder="My design…"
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
