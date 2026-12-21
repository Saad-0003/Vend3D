"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, Lock, Trash2, Unlock } from "lucide-react";

import { Input } from "@/components/ui/input";
import { flatten } from "@/lib/svg-editor/model";
import type { DesignDocument, DesignNode } from "@/lib/svg-editor/types";
import { cn } from "@/lib/utils";

function TinyButton({ label, icon: Icon, onClick }: { label: string; icon: typeof Eye; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="inline-grid size-11 shrink-0 place-items-center rounded-md text-[var(--muted)] hover:bg-[var(--surface-3)] hover:text-[var(--ivory)]"
    >
      <Icon className="size-3.5" strokeWidth={1.6} aria-hidden />
    </button>
  );
}

export function LayersPanel({
  doc,
  selectedIds,
  onSelect,
  onReorder,
  onRename,
  onToggleVisible,
  onToggleLock,
  onDuplicate,
  onDelete,
}: {
  doc: DesignDocument;
  selectedIds: string[];
  onSelect: (ids: string[]) => void;
  onReorder: (id: string, direction: 1 | -1) => void;
  onRename: (id: string, name: string) => void;
  onToggleVisible: (id: string) => void;
  onToggleLock: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const rows = [...doc.nodes].reverse();
  return (
    <div className="flex flex-col gap-1" aria-label="Layers">
      {rows.length === 0 ? (
        <p className="rounded-[12px] border border-dashed border-[var(--hairline)] p-4 text-[13px] text-[var(--muted)]">
          No layers yet. Draw a shape or add text to start.
        </p>
      ) : null}
      {rows.map((node) => (
        <LayerRow
          key={node.id}
          node={node}
          depth={0}
          doc={doc}
          selectedIds={selectedIds}
          onSelect={onSelect}
          onReorder={onReorder}
          onRename={onRename}
          onToggleVisible={onToggleVisible}
          onToggleLock={onToggleLock}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}

function LayerRow({
  node,
  depth,
  doc,
  selectedIds,
  onSelect,
  onReorder,
  onRename,
  onToggleVisible,
  onToggleLock,
  onDuplicate,
  onDelete,
}: {
  node: DesignNode;
  depth: number;
  doc: DesignDocument;
  selectedIds: string[];
  onSelect: (ids: string[]) => void;
  onReorder: (id: string, direction: 1 | -1) => void;
  onRename: (id: string, name: string) => void;
  onToggleVisible: (id: string) => void;
  onToggleLock: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const selected = selectedIds.includes(node.id);
  const [editing, setEditing] = useState(false);
  const children = node.type === "group" ? [...node.children].reverse() : [];
  return (
    <>
      <div
        className={cn(
          "group flex flex-wrap items-center gap-1 rounded-[10px] border px-2 py-1.5",
          selected ? "border-[var(--lime)] bg-[var(--lime-glow)]" : "border-transparent hover:bg-[var(--surface-2)]",
        )}
        style={{ paddingLeft: 8 + depth * 14 }}
      >
        {editing ? (
          <Input
            autoFocus
            aria-label={`Rename ${node.name}`}
            defaultValue={node.name}
            onBlur={(e) => { onRename(node.id, e.target.value); setEditing(false); }}
            onKeyDown={(e) => {
              if (e.key === "Enter") { onRename(node.id, e.currentTarget.value); setEditing(false); }
              if (e.key === "Escape") setEditing(false);
            }}
            className="h-7 min-w-0 flex-1 rounded-md bg-[var(--surface-2)] px-2 text-[13px] text-[var(--ivory)]"
          />
        ) : (
          <button
            type="button"
            aria-label={`Select ${node.name}`}
            aria-pressed={selected}
            onClick={(event) => {
              if (!event.shiftKey) return onSelect([node.id]);
              onSelect(selected ? selectedIds.filter((id) => id !== node.id) : [...selectedIds, node.id]);
            }}
            onDoubleClick={() => setEditing(true)}
            title="Double-click to rename"
            className="min-h-11 min-w-0 basis-full truncate text-left text-[13px] text-[var(--ivory)]"
          >
            {node.name}
          </button>
        )}
        <TinyButton label={node.visible ? `Hide ${node.name}` : `Show ${node.name}`} icon={node.visible ? Eye : EyeOff} onClick={() => onToggleVisible(node.id)} />
        <TinyButton label={node.locked ? `Unlock ${node.name}` : `Lock ${node.name}`} icon={node.locked ? Lock : Unlock} onClick={() => onToggleLock(node.id)} />
        <TinyButton label={`Move ${node.name} forward`} icon={ArrowUp} onClick={() => onReorder(node.id, 1)} />
        <TinyButton label={`Move ${node.name} backward`} icon={ArrowDown} onClick={() => onReorder(node.id, -1)} />
        <TinyButton label={`Duplicate ${node.name}`} icon={Copy} onClick={() => onDuplicate(node.id)} />
        <TinyButton label={`Delete ${node.name}`} icon={Trash2} onClick={() => onDelete(node.id)} />
      </div>
      {children.map((child) => (
        <LayerRow
          key={child.id}
          node={child}
          depth={depth + 1}
          doc={doc}
          selectedIds={selectedIds}
          onSelect={onSelect}
          onReorder={onReorder}
          onRename={onRename}
          onToggleVisible={onToggleVisible}
          onToggleLock={onToggleLock}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
        />
      ))}
    </>
  );
}

/** Used by the editor to give every row a stable, human-readable label. */
export function layerName(doc: DesignDocument, id: string): string {
  return flatten(doc.nodes).find((node) => node.id === id)?.name ?? "Layer";
}
