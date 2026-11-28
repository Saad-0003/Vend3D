"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EDITABLE_FONTS, type DesignNode, type FontId, type TextAlign } from "@/lib/svg-editor/types";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label className="lux-mono text-[10px] tracking-[0.14em] text-[var(--muted)] uppercase">{label}</Label>
      {children}
    </div>
  );
}

const control = "h-10 w-full rounded-[10px] border border-[var(--hairline)] bg-[var(--surface-2)] px-3 text-[13px] text-[var(--ivory)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--lime)]";

export function PropertiesPanel({
  node,
  onChange,
}: {
  node: DesignNode | undefined;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  if (!node) {
    return (
      <p className="rounded-[12px] border border-dashed border-[var(--hairline)] p-4 text-[13px] text-[var(--muted)]">
        Select a shape on the canvas to edit its properties.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Field label="Name">
        <Input aria-label="Object name" value={node.name} onChange={(e) => onChange({ name: e.target.value.slice(0, 80) })} className={control} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Fill">
          <div className="flex gap-2">
            <input type="color" aria-label="Fill colour" value={/^#[0-9a-f]{6}$/i.test(node.fill) ? node.fill : "#c6f135"} onChange={(e) => onChange({ fill: e.target.value })} className="size-10 cursor-pointer rounded-[10px] border border-[var(--hairline)] bg-transparent" />
            <Input aria-label="Fill colour value" value={node.fill} onChange={(e) => onChange({ fill: e.target.value.slice(0, 64) })} className={control} />
          </div>
        </Field>
        <Field label="Stroke">
          <div className="flex gap-2">
            <input type="color" aria-label="Stroke colour" value={/^#[0-9a-f]{6}$/i.test(node.stroke) ? node.stroke : "#0a0a0b"} onChange={(e) => onChange({ stroke: e.target.value })} className="size-10 cursor-pointer rounded-[10px] border border-[var(--hairline)] bg-transparent" />
            <Input aria-label="Stroke colour value" value={node.stroke} onChange={(e) => onChange({ stroke: e.target.value.slice(0, 64) })} className={control} />
          </div>
        </Field>
      </div>
      <Field label={`Stroke width · ${node.strokeWidth}`}>
        <input type="range" min={0} max={40} step={1} aria-label="Stroke width" value={node.strokeWidth} onChange={(e) => onChange({ strokeWidth: Number(e.target.value) })} className="h-2.5 w-full accent-[var(--lime)]" />
      </Field>
      <Field label={`Opacity · ${Math.round(node.opacity * 100)}%`}>
        <input type="range" min={0} max={1} step={0.01} aria-label="Opacity" value={node.opacity} onChange={(e) => onChange({ opacity: Number(e.target.value) })} className="h-2.5 w-full accent-[var(--lime)]" />
      </Field>

      {(node.type === "rect" || node.type === "ellipse" || node.type === "image" || node.type === "text") ? (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Width"><Input type="number" aria-label="Width" value={Math.round(node.width)} onChange={(e) => onChange({ width: Math.max(1, Number(e.target.value)) })} className={control} /></Field>
          {node.type === "text" ? null : (
            <Field label="Height"><Input type="number" aria-label="Height" value={Math.round(node.height)} onChange={(e) => onChange({ height: Math.max(1, Number(e.target.value)) })} className={control} /></Field>
          )}
        </div>
      ) : null}
      {node.type === "rect" ? (
        <Field label="Corner radius"><Input type="number" min={0} aria-label="Corner radius" value={node.cornerRadius} onChange={(e) => onChange({ cornerRadius: Math.max(0, Number(e.target.value)) })} className={control} /></Field>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <Field label="X"><Input type="number" aria-label="X position" value={Math.round(node.x)} onChange={(e) => onChange({ x: Number(e.target.value) })} className={control} /></Field>
        <Field label="Y"><Input type="number" aria-label="Y position" value={Math.round(node.y)} onChange={(e) => onChange({ y: Number(e.target.value) })} className={control} /></Field>
      </div>
      <Field label="Rotation"><Input type="number" aria-label="Rotation" value={Math.round(node.rotation)} onChange={(e) => onChange({ rotation: Number(e.target.value) })} className={control} /></Field>

      {node.type === "text" ? (
        <>
          <Field label="Text"><Input aria-label="Text content" value={node.text} onChange={(e) => onChange({ text: e.target.value.slice(0, 160) })} className={control} /></Field>
          <Field label="Font">
            <select aria-label="Font family" value={node.fontFamily} onChange={(e) => onChange({ fontFamily: e.target.value as FontId })} className={control}>
              {EDITABLE_FONTS.map((font) => <option key={font.id} value={font.id}>{font.label}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Size"><Input type="number" min={6} max={400} aria-label="Font size" value={Math.round(node.fontSize)} onChange={(e) => onChange({ fontSize: Math.max(6, Number(e.target.value)) })} className={control} /></Field>
            <Field label="Weight">
              <select aria-label="Font weight" value={node.fontStyle} onChange={(e) => onChange({ fontStyle: e.target.value })} className={control}>
                <option value="normal">Regular</option>
                <option value="bold">Bold</option>
              </select>
            </Field>
          </div>
          <Field label="Alignment">
            <div role="group" aria-label="Text alignment" className="flex gap-1">
              {(["left", "center", "right"] as TextAlign[]).map((align) => (
                <button key={align} type="button" aria-label={`Align ${align}`} aria-pressed={node.align === align} onClick={() => onChange({ align })} className={`h-10 flex-1 rounded-[10px] border text-[11px] uppercase ${node.align === align ? "border-[var(--lime)] bg-[var(--lime-glow)] text-[var(--ivory)]" : "border-[var(--hairline)] text-[var(--muted)]"}`}>{align}</button>
              ))}
            </div>
          </Field>
        </>
      ) : null}
    </div>
  );
}
