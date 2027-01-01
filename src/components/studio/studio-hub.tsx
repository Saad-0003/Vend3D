"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Droplets,
  Layers,
  Palette,
  Stamp,
  Type,
  Upload,
  RotateCcw,
} from "lucide-react";

import { PageHeader } from "@/components/ui/page-header";
import { PageShell } from "@/components/ui/page-shell";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCents } from "@/lib/format";
import { productPreviewSrc, type Product } from "@/lib/catalog";
import { useAuthStore } from "@/stores/auth-store";
import { useLiveCatalog } from "@/stores/catalog-store";

/** Local draft found under `vend3d-configurator:<slug>`, read defensively. */
type Draft = { updatedAt: number; slug: string; name: string; image: string };

const STRIP = [
  { icon: Palette, label: "Color", caption: "Choose a preset or mix your own." },
  { icon: Droplets, label: "Finish", caption: "Adjust the surface from matte to gloss." },
  { icon: Stamp, label: "Artwork", caption: "Place a logo or draw a design." },
  { icon: Type, label: "Engrave", caption: "Add text on supported products." },
] as const;

/**
 * Resume this browser’s latest draft or start a new product configuration.
 */
export function StudioHub() {
  const { products } = useLiveCatalog();
  const owner = useAuthStore((s) => s.user?.id ?? "guest");
  const [drafts, setDrafts] = useState<Draft[] | null>(null);

  useEffect(() => {
    setDrafts(readDrafts(products, owner));
  }, [products, owner]);

  const latest = drafts?.[0] ?? null;

  return (
    <PageShell aria-label="Studio" className="lux flex flex-col gap-6 md:gap-8">
      <PageHeader
        eyebrow="Studio"
        title="What will you design?"
        intro="Select a starting color and open the 3D editor. Drafts stay in this browser."
      />

      {drafts === null ? (
        <Skeleton className="h-24 w-full rounded-[var(--card-radius)]" />
      ) : latest ? (
        <ResumeRow draft={latest} />
      ) : null}

      <div className="grid items-start gap-8 lg:grid-cols-[1.7fr_1fr] lg:gap-12">
        <ul
          aria-label="Start a new design"
          className="divide-border border-border min-w-0 divide-y border-y"
        >
          {products.map((product) => (
            <BlankCard key={product.id} product={product} />
          ))}
        </ul>
        <div className="flex min-w-0 flex-col gap-6">
          <FeatureStrip />
          <UploadCard />
        </div>
      </div>
    </PageShell>
  );
}

function readDrafts(products: Product[], owner: string): Draft[] {
  if (typeof window === "undefined") return [];
  const found: Draft[] = [];
  const prefix = `vend3d-configurator:${owner}:`;
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key?.startsWith(prefix)) continue;
      const slug = key.slice(prefix.length);
      const product = products.find((p) => p.id === slug);
      if (!product) continue;
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as {
        state?: { updatedAt?: number; history?: { present?: unknown } };
      };
      if (!parsed.state?.history?.present) continue;
      if (!parsed.state.updatedAt) continue;
      found.push({
        updatedAt: parsed.state.updatedAt,
        slug,
        name: product.name,
        image: product.image,
      });
    }
  } catch {
    return [];
  }
  return found.sort((a, b) => b.updatedAt - a.updatedAt);
}

function ResumeRow({ draft }: { draft: Draft }) {
  return (
    <section
      aria-labelledby="resume-heading"
      className="flex flex-wrap items-center gap-3 rounded-[var(--card-radius)] bg-[var(--surface-1)] p-3 sm:gap-5 sm:p-4"
    >
      <div className="relative aspect-square w-14 shrink-0 overflow-hidden rounded-[var(--inner-radius)] bg-[var(--surface-2)]">
        <Image src={productPreviewSrc(draft.image)} alt="" fill sizes="80px" className="object-cover" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="lux-eyebrow text-[var(--lime)]" id="resume-heading">
          Latest draft
        </span>
        <span className="truncate text-sm text-[var(--ivory)]">{draft.name}</span>
      </div>
      <Button
        asChild
        className="min-h-11 rounded-full bg-[var(--ivory)] px-3 text-[var(--ink)] hover:bg-[var(--ivory)]/90"
      >
        <Link href={`/products/${draft.slug}`}>
          <RotateCcw className="size-4" strokeWidth={1.5} aria-hidden />
          Resume
        </Link>
      </Button>
    </section>
  );
}

function BlankCard({ product }: { product: Product }) {
  const [active, setActive] = useState(0);
  const swatch = product.colorways[active] ?? product.colorways[0];
  const slug = colorSlug(swatch?.name ?? "");
  const href = `/products/${product.id}${slug ? `?color=${slug}` : ""}`;

  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 py-3 sm:gap-5 sm:py-4">
      <Link
        href={href}
        aria-label={`Start designing ${product.name}`}
        className="relative size-[clamp(4rem,19vw,6rem)] overflow-hidden rounded-xl bg-[var(--surface-2)]"
      >
        <Image src={productPreviewSrc(product.image)} alt="" fill sizes="96px" className="object-cover" />
      </Link>
      <div className="min-w-0">
        <div className="flex flex-col gap-x-3 gap-y-1 sm:flex-row sm:flex-wrap sm:items-baseline">
          <span className="text-sm font-medium tracking-tight [overflow-wrap:anywhere] sm:text-base">
            {product.name}
          </span>
          <span className="lux-tabular text-[13px] text-[var(--muted)]">
            {formatCents(product.priceCents)}
          </span>
        </div>
        <div
          className="-ml-1.5 flex flex-wrap items-center gap-x-1"
          role="group"
          aria-label={`${product.name} colors`}
        >
          {product.colorways.map((c, i) => (
            <button
              key={c.name}
              type="button"
              aria-label={c.name}
              aria-pressed={active === i}
              onClick={() => setActive(i)}
              className="group grid size-11 place-items-center rounded-full"
            >
              <span
                className="group-aria-pressed:ring-signal size-4 rounded-full ring-1 ring-white/40 ring-offset-[var(--ink)] group-aria-pressed:ring-offset-3"
                style={{ backgroundColor: c.hex }}
              />
            </button>
          ))}
          <span className="hidden text-xs text-[var(--muted)] sm:inline">{swatch?.name}</span>
        </div>
      </div>
      <Button
        asChild
        variant="ghost"
        className="border-border hover:border-signal min-w-11 rounded-full px-2 sm:px-4"
      >
        <Link
          href={href}
          aria-label={`Open ${product.name} in Studio${swatch ? ` in ${swatch.name}` : ""}`}
        >
          <span className="hidden sm:inline">Open</span>
          <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden />
        </Link>
      </Button>
    </li>
  );
}

function UploadCard() {
  return (
    <section aria-labelledby="upload-heading" className="flex flex-col gap-5 rounded-[var(--card-radius)] bg-[var(--surface-1)] p-5">
      <header className="flex items-start gap-3">
        <span className="mt-0.5 shrink-0 text-[var(--lime)]">
          <Upload className="size-5" strokeWidth={1.5} aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h2 id="upload-heading" className="font-sans text-base font-medium text-[var(--ivory)]">
            Add artwork to a product
          </h2>
          <p className="text-[14px] leading-[1.6] text-[var(--muted)]">
            Choose a product, then open Artwork to upload a file or draw a design.
          </p>
        </div>
      </header>
      <Button
        asChild
        variant="ghost"
        className="h-11 w-fit rounded-full px-5 text-[var(--ivory)] ring-1 ring-[var(--hairline-strong)] hover:bg-[var(--surface-2)]"
      >
        <Link href="/shop">Choose a product</Link>
      </Button>
    </section>
  );
}

function FeatureStrip() {
  return (
    <section
      aria-labelledby="features-heading"
      className="flex flex-col gap-5 rounded-[var(--card-radius)] bg-[var(--surface-1)] p-5"
    >
      <h2 id="features-heading" className="sr-only">
        What you can adjust
      </h2>
      <ul className="grid grid-cols-2 gap-5 sm:grid-cols-4 lg:grid-cols-2">
        {STRIP.map(({ icon: Icon, label, caption }) => (
          <li key={label} className="flex flex-col gap-2">
            <span className="text-signal">
              <Icon className="size-4" strokeWidth={1.5} aria-hidden />
            </span>
            <span className="text-sm font-medium">{label}</span>
            <span className="text-[13px] leading-[1.5] text-[var(--muted)]">{caption}</span>
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-2 text-[var(--muted)]">
        <Layers className="size-4" strokeWidth={1.5} aria-hidden />
        <span className="text-xs">Available tools vary by product</span>
      </div>
    </section>
  );
}

function colorSlug(name: string) {
  return name.toLowerCase().replace(/\s+/g, "-");
}
