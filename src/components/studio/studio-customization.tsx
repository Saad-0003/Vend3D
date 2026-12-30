"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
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
import { useAuthStore } from "@/stores/auth-store";
import { uploadArtwork } from "@/lib/products/artwork";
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
  onUploading,
  reduced,
}: {
  product: ProductConfig;
  configuration: Configuration;
  onChange: (next: Configuration) => void;
  decalUrl: string | null;
  onUploading: (active: boolean) => void;
  onDecalChange: (preview: string | null) => void;
  reduced: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const run = useAuthAction();
  const zones = product.decal.zones;
  const settings = configuration.decal;
  const zoneId = settings?.zone ?? zones[0]?.id ?? "";

  useEffect(() => { if (!editorOpen) onDecalChange(null); }, [editorOpen, onDecalChange]);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    onUploading(saving);
    return () => onUploading(false);
  }, [saving, onUploading]);
  const version = useRef(0);
  const change = useRef(onChange);
  useEffect(() => { change.current = onChange; }, [onChange]);
  const latest = useRef(configuration);
  useEffect(() => { latest.current = configuration; }, [configuration]);
  useEffect(() => () => { version.current++; }, []);

  async function attach(file: File) {
    const owner = useAuthStore.getState().user?.id;
    if (!owner) return false;
    const request = ++version.current;
    setSaving(true);
    setError(null);
    try {
      const assetId = await uploadArtwork(file, owner);
      if (request !== version.current || useAuthStore.getState().user?.id !== owner) return false;
      change.current({
        ...latest.current,
        decal: {
          zone: zoneId, scale: 1, rotation: 0, offsetX: 0, offsetY: 0, avoidSeams: true,
          ...latest.current.decal, assetId, name: file.name.slice(0, 80),
        },
      });
      onDecalChange(null);
      return true;
    } catch {
      if (request === version.current) setError("Couldn’t save artwork. Check your connection and retry with a PNG, JPG or SVG under 2 MB.");
      return false;
    } finally {
      if (request === version.current) setSaving(false);
    }
  }

  async function applySvg(svg: string, name: string) {
    const safeName = name.replace(/[^a-z0-9-]/gi, "-").slice(0, 70) || "design";
    if (!await attach(new File([svg], `${safeName}.svg`, { type: "image/svg+xml" }))) {
      throw new Error("Couldn’t save artwork. Your draft is still open. Check your connection and retry.");
    }
  }

  function previewSvg(svg: string) {
    try {
      onDecalChange(URL.createObjectURL(new Blob([sanitizeSvg(svg)], { type: "image/svg+xml" })));
    } catch {
      onDecalChange(null);
    }
  }

  function openEditor() {
    run(() => setEditorOpen(true));
  }

  function handleFile(file: File | null, problem?: string) {
    if (!file) return setError(problem ?? null);
    run(() => { void attach(file); });
  }

  function removeDecal() {
    version.current++;
    setSaving(false);
    onChange({ ...configuration, decal: null });
    onDecalChange(null);
  }

  return (
    <SectionCard
      id="decal"
      icon={<Stamp className="size-5" strokeWidth={1.5} aria-hidden />}
      title="Artwork"
      description={`Upload artwork for the ${zones.map((z) => z.label.toLowerCase()).join(" or ")}.`}
      reduced={reduced}
    >
      {saving && <p role="status">Saving private artwork…</p>}
      {settings && !decalUrl && <div className="text-sm">
        If {settings.name} doesn’t load, choose the file again to keep its placement.
        <button type="button" className="min-h-11 underline" onClick={removeDecal}>Remove artwork</button>
      </div>}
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
