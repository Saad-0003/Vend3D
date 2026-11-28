"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Circle, Ellipse, Group as KonvaGroup, Image as KonvaImage, Layer, Line, Rect, Stage, Text, Transformer } from "react-konva";
import type Konva from "konva";
import type { KonvaEventObject } from "konva/lib/Node";

import {
  applyTransform,
  findNode,
  nodeDefaults,
  removeNodes,
  updateNode,
} from "@/lib/svg-editor/model";
import { safeRect } from "@/lib/svg-editor/export";
import { fontCss } from "@/lib/svg-editor/fonts";
import {
  EDITOR_LIMITS,
  type DesignDocument,
  type DesignNode,
  type EditorTool,
  type ShapeNode,
  type Vec2,
} from "@/lib/svg-editor/types";

export type Viewport = { scale: number; x: number; y: number };

type Props = {
  doc: DesignDocument;
  selectedIds: string[];
  tool: EditorTool;
  viewport: Viewport;
  snap: boolean;
  panMode: boolean;
  onChange: (next: DesignDocument, commit?: boolean) => void;
  onSelect: (ids: string[]) => void;
  onViewport: (next: Viewport) => void;
  onToolDone: () => void;
  onError: (message: string) => void;
};

type DraftShape = { type: "rect" | "ellipse" | "line" | "freehand"; points: number[]; start: Vec2 };

const GRID = 32;
const snapValue = (value: number, enabled: boolean) => (enabled ? Math.round(value / GRID) * GRID : Math.round(value));

function useImages(nodes: DesignNode[]): Map<string, HTMLImageElement> {
  const [images, setImages] = useState<Map<string, HTMLImageElement>>(() => new Map());
  const cache = useRef(new Map<string, HTMLImageElement>());
  const sources = useMemo(
    () => nodes.flatMap((n) => (n.type === "image" ? [n] : n.type === "group" ? n.children.filter((c) => c.type === "image") : [])),
    [nodes],
  );
  const key = sources.map((node) => `${node.id}:${node.type === "image" ? node.src.length : ""}`).join("|");
  useEffect(() => {
    let cancelled = false;
    for (const node of sources) {
      if (node.type !== "image" || !node.src || cache.current.has(node.id)) continue;
      const image = new window.Image();
      image.crossOrigin = "anonymous";
      image.onload = () => {
        if (cancelled) return;
        cache.current.set(node.id, image);
        setImages(new Map(cache.current));
      };
      image.onerror = () => setImages(new Map(cache.current));
      image.src = node.src;
    }
    return () => {
      cancelled = true;
    };
    // `key` changes only when the set of images or their data changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return images;
}

export default function EditorCanvas({
  doc,
  selectedIds,
  tool,
  viewport,
  snap,
  panMode,
  onChange,
  onSelect,
  onViewport,
  onToolDone,
  onError,
}: Props) {
  const wrapper = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage | null>(null);
  const transformer = useRef<Konva.Transformer | null>(null);
  const nodeRefs = useRef(new Map<string, Konva.Node>());
  const [draft, setDraft] = useState<DraftShape | null>(null);
  const [pathDraft, setPathDraft] = useState<number[]>([]);
  const images = useImages(doc.nodes);
  const [size, setSize] = useState({ width: 800, height: 600 });
  const pinch = useRef<{ distance: number; scale: number; center: Vec2; x: number; y: number } | null>(null);

  useEffect(() => {
    const element = wrapper.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      setSize({ width: element.clientWidth, height: element.clientHeight });
    });
    observer.observe(element);
    setSize({ width: element.clientWidth, height: element.clientHeight });
    return () => observer.disconnect();
  }, []);

  const toDoc = useCallback((point: Vec2): Vec2 => ({
    x: (point.x - viewport.x) / viewport.scale,
    y: (point.y - viewport.y) / viewport.scale,
  }), [viewport]);

  const pointer = useCallback((): Vec2 => {
    const stage = stageRef.current;
    if (!stage) return { x: 0, y: 0 };
    const p = stage.getPointerPosition();
    return p ? toDoc({ x: p.x, y: p.y }) : { x: 0, y: 0 };
  }, [toDoc]);

  useEffect(() => {
    const tr = transformer.current;
    if (!tr) return;
    const nodes = selectedIds.length === 1 ? [nodeRefs.current.get(selectedIds[0] ?? "")].filter(Boolean) : [];
    tr.nodes(nodes as Konva.Node[]);
    tr.getLayer()?.batchDraw();
  }, [selectedIds, doc.nodes]);

  function finishDraft() {
    if (!draft) return;
    const point = draft.type === "rect" || draft.type === "ellipse" ? null : draft.points;
    let node: ShapeNode | null = null;
    if (draft.type === "rect" || draft.type === "ellipse") {
      const start = draft.start;
      const end = draft.points.length >= 2 ? { x: draft.points[0] ?? 0, y: draft.points[1] ?? 0 } : start;
      const width = Math.abs(end.x - start.x);
      const height = Math.abs(end.y - start.y);
      if (width > 3 && height > 3) {
        const created = nodeDefaults(draft.type, { x: Math.min(start.x, end.x), y: Math.min(start.y, end.y) });
        node = { ...created, width, height } as ShapeNode;
      }
    } else if (point && point.length >= 4) {
      const created = nodeDefaults(draft.type, { x: 0, y: 0 });
      node = { ...created, points: point } as ShapeNode;
    }
    setDraft(null);
    if (node) {
      try {
        onChange({ ...doc, nodes: [...doc.nodes, node], updatedAt: new Date().toISOString() }, true);
        onSelect([node.id]);
      } catch (error) {
        onError(error instanceof Error ? error.message : "That shape could not be added.");
      }
    }
    onToolDone();
  }

  function finishPath() {
    if (pathDraft.length >= (tool === "polygon" ? 6 : 4)) {
      const created = nodeDefaults(tool === "polygon" ? "polygon" : "path", { x: 0, y: 0 });
      const node = tool === "polygon"
        ? ({ ...created, points: pathDraft } as ShapeNode)
        : ({ ...created, points: pathDraft, closed: false } as ShapeNode);
      onChange({ ...doc, nodes: [...doc.nodes, node], updatedAt: new Date().toISOString() }, true);
      onSelect([node.id]);
    }
    setPathDraft([]);
    onToolDone();
  }

  function handlePointerDown(event: KonvaEventObject<PointerEvent | MouseEvent | TouchEvent>) {
    const native = event.evt;
    if ("touches" in native && native.touches.length >= 2) return;
    if (tool === "select") {
      if (event.target === stageRef.current) onSelect([]);
      return;
    }
    if (tool === "eraser") return;
    const at = pointer();
    if (tool === "text") {
      const node = nodeDefaults("text", { x: snapValue(at.x, snap), y: snapValue(at.y, snap) });
      onChange({ ...doc, nodes: [...doc.nodes, node], updatedAt: new Date().toISOString() }, true);
      onSelect([node.id]);
      onToolDone();
      return;
    }
    if (tool === "polygon" || tool === "pen") {
      setPathDraft((current) => [...current, snapValue(at.x, snap), snapValue(at.y, snap)]);
      return;
    }
    if (tool === "freehand") {
      setDraft({ type: "freehand", points: [at.x, at.y], start: at });
      return;
    }
    setDraft({ type: tool as DraftShape["type"], points: [at.x, at.y], start: at });
  }

  function handlePointerMove() {
    if (!draft) return;
    const at = pointer();
    if (draft.type === "rect" || draft.type === "ellipse") {
      setDraft({ ...draft, points: [snapValue(at.x, snap), snapValue(at.y, snap)] });
    } else if (draft.type === "freehand") {
      setDraft({ ...draft, points: [...draft.points, at.x, at.y] });
    } else {
      setDraft({ ...draft, points: [draft.points[0] ?? 0, draft.points[1] ?? 0, at.x, at.y] });
    }
  }

  function handleWheel(event: KonvaEventObject<WheelEvent>) {
    event.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;
    const old = viewport.scale;
    const direction = event.evt.deltaY > 0 ? -1 : 1;
    const scale = Math.min(4, Math.max(0.25, old * (direction > 0 ? 1.1 : 0.9)));
    const pos = stage.getPointerPosition() ?? { x: 0, y: 0 };
    onViewport({
      scale,
      x: pos.x - ((pos.x - viewport.x) / old) * scale,
      y: pos.y - ((pos.y - viewport.y) / old) * scale,
    });
  }

  function handleTouchMove(event: KonvaEventObject<TouchEvent>) {
    const touches = Array.from(event.evt.touches);
    if (touches.length !== 2) return;
    event.evt.preventDefault();
    const [a, b] = touches;
    if (!a || !b) return;
    const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const center = { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 };
    const previous = pinch.current;
    if (!previous) {
      pinch.current = { distance, scale: viewport.scale, center, x: viewport.x, y: viewport.y };
      return;
    }
    const scale = Math.min(4, Math.max(0.25, (previous.scale * distance) / Math.max(1, previous.distance)));
    const ratio = scale / previous.scale;
    onViewport({
      scale,
      x: center.x - (previous.center.x - previous.x) * ratio,
      y: center.y - (previous.center.y - previous.y) * ratio,
    });
  }

  function handleShapeDown(event: KonvaEventObject<MouseEvent | TouchEvent>, id: string) {
    if (tool === "eraser") {
      event.cancelBubble = true;
      try { onChange(removeNodes(doc, [id]), true); } catch (error) { onError(String(error)); }
      return;
    }
    if (tool !== "select") return;
    event.cancelBubble = true;
    const node = findNode(doc, id);
    if (node?.locked) return;
    const current = event.evt;
    if ("shiftKey" in current && current.shiftKey) {
      onSelect(selectedIds.includes(id) ? selectedIds.filter((s) => s !== id) : [...selectedIds, id]);
    } else {
      onSelect([id]);
    }
  }

  function handleTransformEnd(id: string, event: KonvaEventObject<Event>) {
    const target = event.target;
    const node = findNode(doc, id);
    if (!node || node.locked) return;
    const next = applyTransform(node, {
      x: target.x(),
      y: target.y(),
      scaleX: target.scaleX(),
      scaleY: target.scaleY(),
      rotation: target.rotation(),
    });
    target.scaleX(1);
    target.scaleY(1);
    const others = doc.nodes.filter((n) => n.id !== id);
    const updated = { ...doc, nodes: [...others, next], updatedAt: new Date().toISOString() };
    onChange(updated, true);
  }

  function renderNode(node: DesignNode): React.ReactNode {
    if (!node.visible) return null;
    const common = {
      id: node.id,
      ref: (element: Konva.Node | null) => {
        if (element) nodeRefs.current.set(node.id, element);
        else nodeRefs.current.delete(node.id);
      },
      rotation: node.rotation,
      opacity: node.opacity,
      draggable: tool === "select" && !node.locked,
      onMouseDown: (e: KonvaEventObject<MouseEvent>) => handleShapeDown(e, node.id),
      onTouchStart: (e: KonvaEventObject<TouchEvent>) => handleShapeDown(e, node.id),
      onTransformEnd: (e: KonvaEventObject<Event>) => handleTransformEnd(node.id, e),
      onDragEnd: (e: KonvaEventObject<DragEvent>) => {
        const at = { x: e.target.x(), y: e.target.y() };
        onChange(updateNode(doc, node.id, { x: snapValue(at.x, snap), y: snapValue(at.y, snap) }), true);
      },
    };
    if (node.type === "group") {
      return (
        <KonvaGroup key={node.id} {...common} x={node.x} y={node.y}>
          {node.children.map((child) => renderNode({ ...child, x: child.x, y: child.y } as DesignNode))}
        </KonvaGroup>
      );
    }
    const style = { fill: node.fill, stroke: node.stroke, strokeWidth: node.strokeWidth };
    switch (node.type) {
      case "rect":
        return <Rect key={node.id} {...common} x={node.x} y={node.y} width={node.width} height={node.height} cornerRadius={node.cornerRadius} {...style} />;
      case "ellipse":
        return <Ellipse key={node.id} {...common} x={node.x + node.width / 2} y={node.y + node.height / 2} radiusX={node.width / 2} radiusY={node.height / 2} {...style} />;
      case "image": {
        const image = images.get(node.id);
        return image ? (
          <KonvaImage key={node.id} {...common} x={node.x} y={node.y} width={node.width} height={node.height} image={image} />
        ) : null;
      }
      case "text":
        return (
          <Text
            key={node.id}
            {...common}
            x={node.x}
            y={node.y}
            width={node.width}
            text={node.text}
            fontSize={node.fontSize}
            fontFamily={fontCss(node.fontFamily)}
            fontStyle={node.fontStyle}
            align={node.align}
            fill={node.fill}
          />
        );
      case "polygon":
        return <Line key={node.id} {...common} x={node.x} y={node.y} points={node.points} closed {...style} />;
      case "line":
      case "freehand":
        return <Line key={node.id} {...common} x={node.x} y={node.y} points={node.points} lineCap="round" lineJoin="round" {...style} />;
      case "path":
        return (
          <Line
            key={node.id}
            {...common}
            x={node.x}
            y={node.y}
            points={node.points}
            closed={node.closed}
            lineCap="round"
            lineJoin="round"
            {...style}
          />
        );
    }
  }

  const selected = selectedIds.length === 1 ? findNode(doc, selectedIds[0] ?? "") : undefined;
  const anchors = selected && "points" in selected && selected.points ? selected : null;
  const safe = safeRect(doc);
  const draftNode = draft
    ? draft.type === "freehand"
      ? { type: "freehand", x: 0, y: 0, points: draft.points, stroke: "#c6f135", strokeWidth: 3, fill: "transparent", opacity: 1, rotation: 0, visible: true, locked: true, name: "Draft", id: "draft", strokeScaleEnabled: false }
      : null
    : null;

  return (
    <div ref={wrapper} className="relative size-full overflow-hidden bg-[var(--ink)]" style={{ touchAction: "none" }}>
      <Stage
        ref={stageRef}
        width={size.width}
        height={size.height}
        scaleX={viewport.scale}
        scaleY={viewport.scale}
        x={viewport.x}
        y={viewport.y}
        draggable={panMode}
        onDragEnd={(e) => {
          if (e.target === stageRef.current) onViewport({ ...viewport, x: e.target.x(), y: e.target.y() });
        }}
        onMouseDown={handlePointerDown}
        onMouseMove={handlePointerMove}
        onMouseUp={finishDraft}
        onTouchStart={handlePointerDown}
        onTouchMove={handleTouchMove}
        onTouchEnd={() => {
          if (pinch.current) { pinch.current = null; return; }
          finishDraft();
        }}
        onTouchCancel={() => { pinch.current = null; setDraft(null); }}
        onWheel={handleWheel}
        onDblClick={finishPath}
      >
        <Layer>
          {/* Printable area + safe zone / bleed guide. */}
          <Rect x={0} y={0} width={doc.width} height={doc.height} fill="#141417" stroke="#3a3a40" strokeWidth={2 / viewport.scale} />
          <Rect x={safe.x} y={safe.y} width={safe.width} height={safe.height} stroke="#c6f135" strokeWidth={1 / viewport.scale} dash={[8 / viewport.scale, 6 / viewport.scale]} opacity={0.45} />
          {snap ? (
            <>
              <Line points={[doc.width / 2, 0, doc.width / 2, doc.height]} stroke="#ffffff" opacity={0.12} strokeWidth={1 / viewport.scale} dash={[4 / viewport.scale, 6 / viewport.scale]} />
              <Line points={[0, doc.height / 2, doc.width, doc.height / 2]} stroke="#ffffff" opacity={0.12} strokeWidth={1 / viewport.scale} dash={[4 / viewport.scale, 6 / viewport.scale]} />
            </>
          ) : null}
          {doc.nodes.map(renderNode)}
          {draft && draftNode ? (
            <Line points={draftNode.points} stroke={draftNode.stroke} strokeWidth={draftNode.strokeWidth / viewport.scale} />
          ) : null}
          {draft && (draft.type === "rect" || draft.type === "ellipse") ? (
            draft.type === "rect" ? (
              <Rect
                x={Math.min(draft.start.x, draft.points[0] ?? 0)}
                y={Math.min(draft.start.y, draft.points[1] ?? 0)}
                width={Math.abs((draft.points[0] ?? 0) - draft.start.x)}
                height={Math.abs((draft.points[1] ?? 0) - draft.start.y)}
                stroke="#c6f135"
                strokeWidth={1 / viewport.scale}
                dash={[6 / viewport.scale, 4 / viewport.scale]}
              />
            ) : (
              <Ellipse
                x={(draft.start.x + (draft.points[0] ?? 0)) / 2}
                y={(draft.start.y + (draft.points[1] ?? 0)) / 2}
                radiusX={Math.abs((draft.points[0] ?? 0) - draft.start.x) / 2}
                radiusY={Math.abs((draft.points[1] ?? 0) - draft.start.y) / 2}
                stroke="#c6f135"
                strokeWidth={1 / viewport.scale}
                dash={[6 / viewport.scale, 4 / viewport.scale]}
              />
            )
          ) : null}
          {pathDraft.length > 0 ? (
            <>
              <Line points={pathDraft} stroke="#c6f135" strokeWidth={2 / viewport.scale} />
              {pathDraft.map((value, i) =>
                i % 2 === 0 ? (
                  <Circle
                    key={i}
                    x={value}
                    y={pathDraft[i + 1] ?? 0}
                    radius={6 / viewport.scale}
                    fill="#c6f135"
                  />
                ) : null,
              )}
            </>
          ) : null}
          {anchors
            ? anchors.points.map((value, i) =>
                i % 2 === 0 ? (
                  <Circle
                    key={`anchor-${i}`}
                    x={anchors.x + value}
                    y={anchors.y + (anchors.points[i + 1] ?? 0)}
                    radius={7 / viewport.scale}
                    fill="#0a0a0b"
                    stroke="#c6f135"
                    strokeWidth={2 / viewport.scale}
                    draggable
                    onDragMove={(e) => {
                      const next = [...anchors.points];
                      next[i] = e.target.x() - anchors.x;
                      next[i + 1] = e.target.y() - anchors.y;
                      onChange(updateNode(doc, anchors.id, { points: next }), false);
                    }}
                    onDragEnd={(e) => {
                      const next = [...anchors.points];
                      next[i] = snapValue(e.target.x() - anchors.x, snap);
                      next[i + 1] = snapValue(e.target.y() - anchors.y, snap);
                      onChange(updateNode(doc, anchors.id, { points: next }), true);
                    }}
                  />
                ) : null,
              )
            : null}
          <Transformer
            ref={transformer}
            rotateEnabled
            keepRatio={false}
            enabledAnchors={["top-left", "top-center", "top-right", "middle-left", "middle-right", "bottom-left", "bottom-center", "bottom-right"]}
            anchorSize={12 / viewport.scale}
            anchorStroke="#c6f135"
            anchorFill="#0a0a0b"
            borderStroke="#c6f135"
            rotateAnchorOffset={24 / viewport.scale}
            boundBoxFunc={(oldBox, newBox) => (newBox.width < 8 || newBox.height < 8 ? oldBox : newBox)}
          />
        </Layer>
      </Stage>
      <span className="lux-mono pointer-events-none absolute bottom-2 left-3 text-[10px] tracking-[0.12em] text-[var(--faint)] uppercase">
        {doc.width} × {doc.height} · {Math.round(viewport.scale * 100)}% · max {EDITOR_LIMITS.objects} objects
      </span>
      <span className="sr-only" aria-live="polite">{selected ? `Selected ${selected.name}` : "Nothing selected"}</span>
    </div>
  );
}
