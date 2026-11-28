"use client";

import { useState, type ReactNode } from "react";
import { Info, Stamp, SlidersHorizontal } from "lucide-react";

import { DecalControls } from "@/components/studio/decal-controls";
import { DecalDropzone } from "@/components/studio/controls/decal-dropzone";
import { SectionCard } from "@/components/studio/studio-section-card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { ExtraConfig, ProductConfig } from "@/lib/products/config";
import type { Configuration } from "@/lib/products/configuration";
import { useAuthAction } from "@/components/auth/auth-gate";
import { clearDecalAsset, rememberDecalAsset, setDecalAsset } from "@/lib/products/decal-assets";
import { SvgEditorDialog } from "@/components/svg-editor/svg-editor-dialog";
import { sanitizeSvg } from "@/lib/svg-editor/sanitize";

/**
 * The decal, options and details sections of the customization panel. Each one
 * is built from the product config; the panel owns their order and scrolling.
 */
export function DecalPanel({
  product,
  configuration,
  onChange,
  decalUrl,
  onDecalChange,
  reduced,
}: {
  product: ProductConfig;
  configuration: Configuration;
  onChange: (next: Configuration) => void;
  decalUrl: string | null;
  onDecalChange: () => void;
  reduced: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const run = useAuthAction();
  const zones = product.decal.zones;
  const settings = configuration.decal;
  const zoneId = settings?.zone ?? zones[0]?.id ?? "";

  /** The editor exports an SVG File into the exact same handler as an upload. */
  function applySvg(svg: string, name: string) {
    try {
      const clean = sanitizeSvg(svg);
      const safeName = `${product.slug}-${name}`.replace(/[^a-z0-9-]/gi, "-").slice(0, 70) || "design";
      handleFile(new File([clean], `${safeName}.svg`, { type: "image/svg+xml" }));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "The design could not be sanitized.");
    }
  }

  /** Debounced preview from the editor: same asset store, no persistence churn. */
  function previewSvg(svg: string) {
    try {
      const name = settings?.name ?? `${product.slug}-preview.svg`;
      const blob = new Blob([sanitizeSvg(svg)], { type: "image/svg+xml" });
      setDecalAsset(product.slug, { url: URL.createObjectURL(blob), name, mime: "image/svg+xml" });
      onDecalChange();
    } catch {
      // A transient preview failure must never replace a working decal.
    }
  }

  function openEditor() {
    run(() => setEditorOpen(true));
  }

  function handleFile(file: File | null, problem?: string) {
    if (!file) {
      setError(problem ?? null);
      return;
    }
    setError(null);
    // The chosen File lives in this closure until sign-in succeeds, so the
    // shopper never has to pick it again.
    run(() => {
      const name = file.name.slice(0, 80);
      setDecalAsset(product.slug, { url: URL.createObjectURL(file), name, mime: file.type });
      onChange({
        ...configuration,
        decal: {
          name,
          zone: zones[0]?.id ?? "",
          scale: 1,
          rotation: 0,
          offsetX: 0,
          offsetY: 0,
          avoidSeams: true,
        },
      });
      onDecalChange();
      // Persist the bytes too: a cart line or saved design reopened after a
      // reload must restore the artwork, not just its transform settings.
      const reader = new FileReader();
      reader.onload = () => {
        rememberDecalAsset(product.slug, name, String(reader.result), file.type);
      };
      reader.readAsDataURL(file);
    });
  }

  function removeDecal() {
    clearDecalAsset(product.slug);
    onChange({ ...configuration, decal: null });
    onDecalChange();
  }

  return (
    <SectionCard
      id="decal"
      icon={<Stamp className="size-5" strokeWidth={1.5} aria-hidden />}
      title="Custom decals"
      description={`Upload artwork for the ${zones.map((z) => z.label.toLowerCase()).join(" or ")}.`}
      reduced={reduced}
    >
      {decalUrl && settings ? (
        <DecalControls
          zones={zones}
          thumbnailUrl={decalUrl}
          settings={settings}
          onChange={(next) => onChange({ ...configuration, decal: next })}
          onReplace={() => setError(null)}
          onRemove={removeDecal}
          onFile={handleFile}
          onCreateDesign={openEditor}
        />
      ) : (
        <DecalDropzone onFile={handleFile} onCreateDesign={openEditor} />
      )}
      <SvgEditorDialog
        open={editorOpen}
        onOpenChange={setEditorOpen}
        product={product}
        zoneId={zoneId}
        onApply={applySvg}
        onPreview={previewSvg}
      />
      {error ? (
        <p role="alert" className="lux-mono text-[11px] tracking-[0.12em] text-[var(--destructive)] uppercase">
          {error}
        </p>
      ) : null}
    </SectionCard>
  );
}

export function OptionsPanel({
  product,
  configuration,
  onChange,
  reduced,
}: {
  product: ProductConfig;
  configuration: Configuration;
  onChange: (next: Configuration) => void;
  reduced: boolean;
}) {
  return (
    <SectionCard
      id="options"
      icon={<SlidersHorizontal className="size-5" strokeWidth={1.5} aria-hidden />}
      title="Options"
      description="Size, capacity and fit choices for this product."
      reduced={reduced}
    >
      {product.extras.map((extra) => (
        <ExtraRow
          key={extra.id}
          extra={extra}
          value={configuration.extras[extra.id]}
          onChange={(value) =>
            onChange({ ...configuration, extras: { ...configuration.extras, [extra.id]: value } })
          }
        />
      ))}
    </SectionCard>
  );
}

function ExtraRow({
  extra,
  value,
  onChange,
}: {
  extra: ExtraConfig;
  value: string | boolean | undefined;
  onChange: (value: string | boolean) => void;
}) {
  if (extra.type === "toggle") {
    return (
      <label className="flex items-center justify-between gap-4">
        <span className="text-[15px] text-[var(--ivory)]">{extra.label}</span>
        <Switch aria-label={extra.label} checked={value === true} onCheckedChange={(v) => onChange(v)} />
      </label>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="lux-mono text-[11px] tracking-[0.16em] text-[var(--muted)] uppercase">{extra.label}</span>
      <ToggleGroup
        type="single"
        value={typeof value === "string" ? value : ""}
        onValueChange={(v) => {
          if (v) onChange(v);
        }}
        aria-label={extra.label}
        className="flex-wrap"
      >
        {extra.options.map((o) => (
          <ToggleGroupItem key={o.value} value={o.value}>
            {o.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}

export function DetailsPanel({ product, reduced }: { product: ProductConfig; reduced: boolean }) {
  const items: { id: string; label: string; body: ReactNode }[] = [
    { id: "materials", label: "Materials", body: product.details.materials },
    { id: "dimensions", label: "Dimensions", body: product.details.dimensions },
    { id: "care", label: "Care", body: product.details.care },
    { id: "production", label: "Production time", body: product.details.productionTime },
    { id: "shipping", label: "Shipping", body: product.details.shipping },
  ];
  return (
    <SectionCard
      id="details"
      icon={<Info className="size-5" strokeWidth={1.5} aria-hidden />}
      title="Details"
      description="Materials, care and how it reaches you."
      reduced={reduced}
    >
      <Accordion type="single" collapsible defaultValue="materials">
        {items.map((item) => (
          <AccordionItem key={item.id} value={item.id}>
            <AccordionTrigger>{item.label}</AccordionTrigger>
            <AccordionContent>{item.body}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </SectionCard>
  );
}
