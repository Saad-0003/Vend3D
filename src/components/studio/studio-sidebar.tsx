"use client";

import { useState } from "react";
import { Gauge, Palette, Type, ImagePlus, SlidersHorizontal } from "lucide-react";

import { DecalPanel, OptionsPanel } from "@/components/studio/studio-customization";
import { EngraveControl } from "@/components/studio/controls/engrave-control";
import { FinishControl } from "@/components/studio/controls/finish-control";
import { HueColorControl, hueColor } from "@/components/studio/controls/hue-color-control";
import { SectionCard } from "@/components/studio/studio-section-card";
import { sectionsFor } from "@/components/studio/section-types";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { ProductConfig } from "@/lib/products/config";
import { ENGRAVE_COLORS } from "@/lib/products/config";
import { clampFinish, hexToHue, isHex, type Configuration } from "@/lib/products/configuration";
import { cn } from "@/lib/utils";

import type { WorkspaceTool } from "@/components/ui/workspace";

export function studioTools({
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
  const common = { product, configuration, onChange, reduced };
  const tools: WorkspaceTool[] = [
    { id: "colour", label: "Color", icon: Palette, content: <ColourSection {...common} /> },
    { id: "finish", label: "Finish", icon: Gauge, content: <FinishSection {...common} /> },
    { id: "engrave", label: "Text", icon: Type, content: <EngraveSection {...common} /> },
    { id: "decal", label: "Artwork", icon: ImagePlus,
      content: <DecalPanel {...common} onUploading={onUploading} decalUrl={decalUrl} onDecalChange={onDecalChange} /> },
    { id: "options", label: "Options", icon: SlidersHorizontal, content: <OptionsPanel {...common} /> },
  ];
  return tools.filter(({ id }) => sectionsFor(product).some((key) => id === key));
}

function ColourSection({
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
  const choices = product.parts.filter((p) => p.allowCustomColor);
  const [choice, setChoice] = useState("");
  const part = choices.find((p) => p.id === choice) ?? choices[0];
  if (!part) return null;
  const partId = part.id;
  const current = configuration.parts[partId]?.color ?? part.swatches[0]?.hex ?? "#c6f135";
  const finish = configuration.parts[partId]?.finish ?? 0;

  function setColor(hex: string) {
    onChange({ ...configuration, parts: { ...configuration.parts, [partId]: { color: hex, finish } } });
  }

  return (
    <SectionCard
      id="colour"
      icon={<Palette className="size-5" strokeWidth={1.5} aria-hidden />}
      title="Product color"
      description="Choose a swatch or drag the slider to preview a color."
      reduced={reduced}
    >
      {choices.length > 1 && <label className="flex items-center justify-between gap-2 text-sm">Product part
        <select className="h-11 min-w-0 max-w-[65%] rounded-lg bg-[var(--surface-2)] px-2" value={part.id} onChange={(event) => setChoice(event.target.value)}>
          {choices.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
      </label>}
      <ul aria-label={`${part.label} presets`} className="flex flex-wrap items-center gap-3">
        {part.swatches.map((s) => {
          const selected = current.toLowerCase() === s.hex.toLowerCase();
          return (
            <li key={s.name}>
              <button
                type="button"
                aria-label={`${s.name} ${s.hex}`}
                aria-pressed={selected}
                onClick={() => setColor(s.hex)}
                className={cn(
                  "flex size-11 items-center justify-center rounded-full transition-shadow duration-150",
                  selected ? "ring-2 ring-[var(--lime)] ring-offset-2 ring-offset-[var(--surface-1)]" : "ring-1 ring-[var(--hairline-strong)]",
                )}
              >
                <span className="block size-7 rounded-full" style={{ backgroundColor: s.hex }} />
              </button>
            </li>
          );
        })}
      </ul>

      <HueColorControl
        interactive
        label={`${part.label} hue`}
        selectedColor={current}
        hue={hexToHue(current)}
        onHueChange={(h) => setColor(hueColor(h))}
      />

      <details>
        <summary className="cursor-pointer py-3 text-sm text-[var(--muted)]">Enter a color code</summary>
        <HexInput value={current} onValid={setColor} label={`${part.label} hex color`} />
      </details>
    </SectionCard>
  );
}

/** Hex input that commits only valid six-digit colours. Invalid text is shown, never applied. */
function HexInput({ value, onValid, label }: { value: string; onValid: (hex: string) => void; label: string }) {
  const [draft, setDraft] = useState(value);
  const [invalid, setInvalid] = useState(false);
  const [lastValue, setLastValue] = useState(value);

  // Re-sync when the colour changes from a control other than this input.
  if (value !== lastValue) {
    setLastValue(value);
    setDraft(value);
    setInvalid(false);
  }

  const errorId = `hex-err-${label.replace(/\s+/g, "-")}`;
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={errorId.replace("err", "input")} className="lux-mono text-[11px] tracking-[0.16em] text-[var(--muted)] uppercase">
        Hex
      </Label>
      <Input
        id={errorId.replace("err", "input")}
        value={draft}
        onChange={(e) => {
          const next = e.target.value;
          setDraft(next);
          const ok = isHex(next);
          setInvalid(!ok);
          if (ok) {
            onValid(next.toUpperCase());
            setLastValue(next.toUpperCase());
          }
        }}
        aria-invalid={invalid}
        aria-describedby={invalid ? errorId : undefined}
        className="lux-mono h-11 rounded-full bg-[var(--surface-2)] px-4 text-[var(--ivory)] ring-1 ring-[var(--hairline)]"
        maxLength={7}
        spellCheck={false}
      />
      {invalid ? (
        <p id={errorId} role="alert" className="lux-mono text-[11px] tracking-[0.12em] text-[var(--destructive)]">
          Use a six-digit hex, like #C6F135
        </p>
      ) : null}
    </div>
  );
}

function FinishSection({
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
  const choices = product.parts.filter((p) => p.finishable);
  const [choice, setChoice] = useState("");
  const part = choices.find((p) => p.id === choice) ?? choices[0];
  if (!part) return null;
  const current = configuration.parts[part.id];
  const gloss = current?.finish ?? part.glossRange[0];

  return (
    <SectionCard
      id="finish"
      icon={<Gauge className="size-5" strokeWidth={1.5} aria-hidden />}
      title="Finish"
      description={`Adjust the ${part.label.toLowerCase()} from matte to glossy.`}
      reduced={reduced}
    >
      {choices.length > 1 && <label className="flex items-center justify-between gap-2 text-sm">Product part
        <select className="h-11 min-w-0 max-w-[65%] rounded-lg bg-[var(--surface-2)] px-2" value={part.id} onChange={(event) => setChoice(event.target.value)}>
          {choices.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
      </label>}
      <FinishControl
        interactive
        label={`${part.label} finish`}
        gloss={gloss}
        min={part.glossRange[0]}
        max={part.glossRange[1]}
        onGlossChange={(next) =>
          onChange({
            ...configuration,
            parts: {
              ...configuration.parts,
              [part.id]: {
                color: current?.color ?? part.swatches[0]?.hex ?? "#c6f135",
                finish: clampFinish(part, next),
              },
            },
          })
        }
      />
    </SectionCard>
  );
}

function EngraveSection({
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
  const { engrave } = configuration;
  const maxChars = product.engrave.maxChars;

  return (
    <SectionCard
      id="engrave"
      icon={<Type className="size-5" strokeWidth={1.5} aria-hidden />}
      title="Laser engraving"
      description={`Up to ${maxChars} characters on the ${product.engrave.zones.map((z) => z.label.toLowerCase()).join(" or ")}.`}
      reduced={reduced}
    >
      <label className="flex items-center justify-between gap-4">
        <span className="text-[15px] text-[var(--ivory)]">Engrave text</span>
        <Switch
          aria-label="Enable engraving"
          checked={engrave.enabled}
          onCheckedChange={(enabled) => onChange({ ...configuration, engrave: { ...engrave, enabled } })}
        />
      </label>

      {engrave.enabled ? (
        <>
          <div className="flex flex-col gap-2">
            <Label htmlFor="engrave-text" className="lux-mono text-[11px] tracking-[0.16em] text-[var(--muted)] uppercase">
              Text
            </Label>
            <Input
              id="engrave-text"
              value={engrave.text}
              maxLength={maxChars}
              onChange={(e) => onChange({ ...configuration, engrave: { ...engrave, text: e.target.value } })}
              placeholder="Your text"
              className="h-11 rounded-full bg-[var(--surface-2)] px-4 text-[var(--ivory)] ring-1 ring-[var(--hairline)]"
            />
            <p className="lux-mono text-[11px] tracking-[0.12em] text-[var(--muted)] uppercase">
              {engrave.text.length} / {maxChars}
            </p>
            <p
              aria-hidden
              data-testid="engrave-preview"
              className="truncate rounded-[var(--inner-radius)] bg-[var(--surface-2)] px-4 py-3 text-[20px] ring-1 ring-[var(--hairline)]"
              style={{
                fontFamily: product.engrave.fonts.find((f) => f.id === engrave.font)?.css,
                color: engrave.color,
              }}
            >
              {engrave.text.trim() || "Your text"}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <span className="lux-mono text-[11px] tracking-[0.16em] text-[var(--muted)] uppercase">Font</span>
            <ToggleGroup
              type="single"
              value={engrave.font}
              onValueChange={(v) => {
                if (v) onChange({ ...configuration, engrave: { ...engrave, font: v } });
              }}
              aria-label="Engraving font"
              className="flex-wrap"
            >
              {product.engrave.fonts.map((f) => (
                <ToggleGroupItem key={f.id} value={f.id} style={{ fontFamily: f.css }}>
                  {f.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          <div className="flex flex-col gap-2">
            <span className="lux-mono text-[11px] tracking-[0.16em] text-[var(--muted)] uppercase">
              Engraving colour
            </span>
            <ul aria-label="Engraving colour" className="flex flex-wrap items-center gap-2.5">
              {ENGRAVE_COLORS.map((swatch) => {
                const selected = engrave.color.toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <li key={swatch.name}>
                    <button
                      type="button"
                      aria-label={`${swatch.name} ${swatch.hex}`}
                      aria-pressed={selected}
                      onClick={() => onChange({ ...configuration, engrave: { ...engrave, color: swatch.hex.toUpperCase() } })}
                      className={cn(
                        "flex size-11 items-center justify-center rounded-full transition-shadow duration-150",
                        selected
                          ? "ring-2 ring-[var(--lime)] ring-offset-2 ring-offset-[var(--surface-1)]"
                          : "ring-1 ring-[var(--hairline-strong)]",
                      )}
                    >
                      <span className="block size-6 rounded-full" style={{ backgroundColor: swatch.hex }} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <EngraveControl
            depthMm={engrave.depthMm}
            material="FIBER"
            onDepthChange={(depthMm) => onChange({ ...configuration, engrave: { ...engrave, depthMm } })}
          />

          <div className="flex flex-col gap-2">
            <span className="lux-mono text-[11px] tracking-[0.16em] text-[var(--muted)] uppercase">
              Size · {engrave.sizePct}%
            </span>
            <input
              type="range"
              min={40}
              max={100}
              step={1}
              value={engrave.sizePct}
              aria-label="Engraving size"
              aria-valuetext={`${engrave.sizePct} percent`}
              onChange={(e) =>
                onChange({ ...configuration, engrave: { ...engrave, sizePct: Number(e.target.value) } })
              }
              className="h-11 w-full cursor-pointer touch-none accent-[var(--lime)]"
            />
          </div>
        </>
      ) : null}
    </SectionCard>
  );
}
