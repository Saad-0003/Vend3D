"use client";

import {
  Circle,
  Copy,
  Eraser,
  Grid2X2,
  Hand,
  Hexagon,
  Image as ImageIcon,
  Minus,
  MousePointer2,
  Pencil,
  PenTool,
  Redo2,
  Square,
  Trash2,
  Type,
  Undo2,
  ZoomIn,
  ZoomOut,
  Group as GroupIcon,
  Ungroup,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { TOOL_LABELS, type EditorTool } from "@/lib/svg-editor/types";
import type { AlignMode } from "@/lib/svg-editor/model";
import { cn } from "@/lib/utils";

const TOOLS: { id: EditorTool; icon: typeof Square }[] = [
  { id: "select", icon: MousePointer2 },
  { id: "rect", icon: Square },
  { id: "ellipse", icon: Circle },
  { id: "polygon", icon: Hexagon },
  { id: "line", icon: Minus },
  { id: "pen", icon: PenTool },
  { id: "freehand", icon: Pencil },
  { id: "text", icon: Type },
  { id: "image", icon: ImageIcon },
  { id: "eraser", icon: Eraser },
];

function IconButton({
  label,
  icon: Icon,
  active,
  disabled,
  onClick,
}: {
  label: string;
  icon: typeof Square;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      aria-pressed={active}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "size-10 shrink-0 rounded-[10px] text-[var(--muted)] hover:bg-[var(--surface-3)] hover:text-[var(--ivory)]",
        active && "bg-[var(--lime)] text-[var(--ink)] hover:bg-[var(--lime)] hover:text-[var(--ink)]",
      )}
    >
      <Icon className="size-4" strokeWidth={1.6} aria-hidden />
    </Button>
  );
}

export function EditorToolbar({
  tool,
  onTool,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  snap,
  onSnap,
  panMode,
  onPan,
  zoom,
  onZoom,
  onAlign,
  onDistribute,
  onGroup,
  onUngroup,
  onDuplicate,
  onDelete,
  onImportImage,
  hasSelection,
}: {
  tool: EditorTool;
  onTool: (tool: EditorTool) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  snap: boolean;
  onSnap: () => void;
  panMode: boolean;
  onPan: () => void;
  zoom: number;
  onZoom: (factor: number) => void;
  onAlign: (mode: AlignMode) => void;
  onDistribute: (axis: "x" | "y") => void;
  onGroup: () => void;
  onUngroup: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onImportImage: () => void;
  hasSelection: boolean;
}) {
  return (
    <div role="toolbar" aria-label="Design tools" className="flex flex-col gap-3 border-b border-[var(--hairline)] px-3 py-3 lg:flex-row lg:items-center lg:gap-5">
      <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0">
        {TOOLS.map(({ id, icon }) => (
          <IconButton
            key={id}
            label={TOOL_LABELS[id]}
            icon={icon}
            active={tool === id}
            onClick={() => {
              onTool(id);
              if (id === "image") onImportImage();
            }}
          />
        ))}
      </div>
      <span className="hidden h-7 w-px bg-[var(--hairline)] lg:block" aria-hidden />
      <div className="flex flex-wrap items-center gap-1">
        <IconButton label="Undo (Ctrl+Z)" icon={Undo2} disabled={!canUndo} onClick={onUndo} />
        <IconButton label="Redo (Ctrl+Y)" icon={Redo2} disabled={!canRedo} onClick={onRedo} />
        <IconButton label="Pan (hold Space)" icon={Hand} active={panMode} onClick={onPan} />
        <IconButton label="Snap to grid" icon={Grid2X2} active={snap} onClick={onSnap} />
        <IconButton label="Zoom out" icon={ZoomOut} onClick={() => onZoom(0.85)} />
        <span className="lux-mono w-11 text-center text-[11px] text-[var(--muted)]">{Math.round(zoom * 100)}%</span>
        <IconButton label="Zoom in" icon={ZoomIn} onClick={() => onZoom(1.18)} />
      </div>
      <span className="hidden h-7 w-px bg-[var(--hairline)] lg:block" aria-hidden />
      <div className="flex flex-wrap items-center gap-1">
        {(["left", "center", "right", "top", "middle", "bottom"] as AlignMode[]).map((mode) => (
          <Button
            key={mode}
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Align ${mode}`}
            title={`Align ${mode}`}
            disabled={!hasSelection}
            onClick={() => onAlign(mode)}
            className="size-10 rounded-[10px] text-[11px] text-[var(--muted)] hover:bg-[var(--surface-3)] hover:text-[var(--ivory)]"
          >
            {mode.slice(0, 1).toUpperCase()}
          </Button>
        ))}
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Distribute horizontally" title="Distribute horizontally" disabled={!hasSelection} onClick={() => onDistribute("x")} className="size-10 rounded-[10px] text-[11px] text-[var(--muted)]">↔</Button>
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Distribute vertically" title="Distribute vertically" disabled={!hasSelection} onClick={() => onDistribute("y")} className="size-10 rounded-[10px] text-[11px] text-[var(--muted)]">↕</Button>
        <IconButton label="Group (Ctrl+G)" icon={GroupIcon} disabled={!hasSelection} onClick={onGroup} />
        <IconButton label="Ungroup" icon={Ungroup} disabled={!hasSelection} onClick={onUngroup} />
        <IconButton label="Duplicate (Ctrl+D)" icon={Copy} disabled={!hasSelection} onClick={onDuplicate} />
        <IconButton label="Delete (Del)" icon={Trash2} disabled={!hasSelection} onClick={onDelete} />
      </div>
    </div>
  );
}
