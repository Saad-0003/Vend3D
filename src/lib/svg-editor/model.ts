import { z } from "zod";

import {
  EDITOR_LIMITS,
  EDITOR_VERSION,
  type DesignDocument,
  type DesignNode,
  type FontId,
  type ShapeNode,
  type Vec2,
} from "@/lib/svg-editor/types";

/** zod is the single boundary guard for persisted / imported design JSON. */
const baseSchema = z.object({
  id: z.string().min(1),
  name: z.string().max(80),
  visible: z.boolean(),
  locked: z.boolean(),
  x: z.number().finite(),
  y: z.number().finite(),
  rotation: z.number().finite(),
  opacity: z.number().min(0).max(1),
  fill: z.string().max(64),
  stroke: z.string().max(64),
  strokeWidth: z.number().min(0).max(40),
});

const points = z.array(z.number().finite()).max(EDITOR_LIMITS.pathPoints * 2);
const dimensions = { width: z.number().finite().min(1), height: z.number().finite().min(1) };

export const shapeSchema = z.discriminatedUnion("type", [
  baseSchema.extend({ type: z.literal("rect"), ...dimensions, cornerRadius: z.number().min(0).max(500) }),
  baseSchema.extend({ type: z.literal("ellipse"), ...dimensions }),
  baseSchema.extend({ type: z.literal("polygon"), points }),
  baseSchema.extend({ type: z.literal("line"), points }),
  baseSchema.extend({ type: z.literal("path"), points, closed: z.boolean() }),
  baseSchema.extend({ type: z.literal("freehand"), points }),
  baseSchema.extend({
    type: z.literal("text"),
    text: z.string().max(160),
    fontFamily: z.string().max(40),
    fontSize: z.number().min(6).max(400),
    fontStyle: z.enum(["normal", "bold"]),
    align: z.enum(["left", "center", "right"]),
    width: z.number().finite().min(10),
  }),
  baseSchema.extend({ type: z.literal("image"), src: z.string().max(4_000_000), ...dimensions }),
]);

export const designNodeSchema = z.union([
  shapeSchema,
  baseSchema.extend({ type: z.literal("group"), children: z.array(shapeSchema).max(EDITOR_LIMITS.objects) }),
]);

export const designDocumentSchema = z.object({
  version: z.literal(EDITOR_VERSION),
  id: z.string().min(1),
  slug: z.string().min(1),
  name: z.string().max(80),
  zone: z.string().min(1),
  width: z.number().min(1).max(4096),
  height: z.number().min(1).max(4096),
  nodes: z.array(designNodeSchema).max(EDITOR_LIMITS.objects),
  updatedAt: z.string(),
});

let idSeq = 0;
export function newId(prefix = "n"): string {
  idSeq += 1;
  return `${prefix}-${Date.now().toString(36)}-${idSeq.toString(36)}`;
}

export function createDocument(
  slug: string,
  zone: string,
  width: number,
  height: number,
  name = "Untitled design",
): DesignDocument {
  return {
    version: EDITOR_VERSION,
    id: newId("d"),
    slug,
    name,
    zone,
    width,
    height,
    nodes: [],
    updatedAt: new Date().toISOString(),
  };
}

export function nodeDefaults(type: ShapeNode["type"], at: Vec2): ShapeNode {
  const base = {
    id: newId(),
    name: type.charAt(0).toUpperCase() + type.slice(1),
    visible: true,
    locked: false,
    x: Math.round(at.x),
    y: Math.round(at.y),
    rotation: 0,
    opacity: 1,
    fill: type === "text" ? "#f3f0e8" : "#c6f135",
    stroke: "#0a0a0b",
    strokeWidth: 0,
  };
  switch (type) {
    case "rect":
      return { ...base, type, width: 120, height: 80, cornerRadius: 0 };
    case "ellipse":
      return { ...base, type, width: 120, height: 120 };
    case "polygon":
      return { ...base, type, points: [60, 0, 120, 90, 0, 90] };
    case "line":
      return { ...base, type, points: [0, 0, 140, 0], stroke: "#f3f0e8", strokeWidth: 4 };
    case "path":
      return { ...base, type, points: [0, 0, 70, 40, 140, 0], closed: false, stroke: "#f3f0e8", strokeWidth: 4 };
    case "freehand":
      return { ...base, type, points: [0, 0, 20, 12, 40, 0], stroke: "#f3f0e8", strokeWidth: 4 };
    case "text":
      return {
        ...base,
        type,
        text: "Your text",
        fontFamily: "poppins" satisfies FontId,
        fontSize: 48,
        fontStyle: "normal",
        align: "left",
        width: 320,
      };
    case "image":
      return { ...base, type, src: "", width: 160, height: 160 };
  }
}

export function flatten(nodes: DesignNode[]): DesignNode[] {
  return nodes.flatMap((node) =>
    node.type === "group" ? [node, ...node.children] : [node],
  );
}

export function countObjects(doc: DesignDocument): number {
  return flatten(doc.nodes).filter((node) => node.type !== "group").length;
}

export function countPoints(doc: DesignDocument): number {
  return flatten(doc.nodes).reduce((sum, node) => {
    if (!("points" in node)) return sum;
    // A closed shape implicitly repeats its first point; count it for the cap.
    const extra = node.type === "path" && node.closed ? 2 : 0;
    return sum + node.points.length / 2 + extra;
  }, 0);
}

/** Friendly, actionable limit messages — never a silent truncation. */
export function limitError(doc: DesignDocument, extra: ShapeNode[] = []): string | null {
  if (countObjects(doc) + extra.length > EDITOR_LIMITS.objects) {
    return `This design already has ${EDITOR_LIMITS.objects} objects. Remove one before adding another.`;
  }
  const nextPoints = countPoints(doc) + extra.reduce((sum, node) => {
    if (!("points" in node)) return sum;
    return sum + node.points.length / 2 + (node.type === "path" && node.closed ? 2 : 0);
  }, 0);
  if (nextPoints > EDITOR_LIMITS.totalPoints) {
    return `This design has too many path points (max ${EDITOR_LIMITS.totalPoints}). Simplify a path first.`;
  }
  return null;
}

export function addNode(doc: DesignDocument, node: DesignNode): DesignDocument {
  const problem = limitError(doc, node.type === "group" ? node.children : [node as ShapeNode]);
  if (problem) throw new Error(problem);
  return { ...doc, nodes: [...doc.nodes, node], updatedAt: new Date().toISOString() };
}

export function findNode(doc: DesignDocument, id: string): DesignNode | undefined {
  return flatten(doc.nodes).find((node) => node.id === id);
}

export function updateNode<K extends DesignNode["type"]>(
  doc: DesignDocument,
  id: string,
  patch: Partial<Extract<DesignNode, { type: K }>>,
): DesignDocument {
  const nodes = doc.nodes.map((node) => {
    if (node.id === id) return { ...node, ...patch } as DesignNode;
    if (node.type !== "group") return node;
    const children = node.children.map((child) =>
      child.id === id ? ({ ...child, ...patch } as ShapeNode) : child,
    );
    return children.some((child, i) => child !== node.children[i]) ? { ...node, children } : node;
  });
  return { ...doc, nodes, updatedAt: new Date().toISOString() };
}

export function removeNodes(doc: DesignDocument, ids: string[]): DesignDocument {
  const set = new Set(ids);
  const nodes = doc.nodes
    .filter((node) => !set.has(node.id))
    .map((node) =>
      node.type === "group"
        ? { ...node, children: node.children.filter((child) => !set.has(child.id)) }
        : node,
    );
  return { ...doc, nodes, updatedAt: new Date().toISOString() };
}

/** Direction +1 moves toward the front (later in the array). */
export function reorderNode(doc: DesignDocument, id: string, direction: 1 | -1): DesignDocument {
  const nodes = [...doc.nodes];
  const index = nodes.findIndex((node) => node.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= nodes.length) return doc;
  [nodes[index], nodes[target]] = [nodes[target] as DesignNode, nodes[index] as DesignNode];
  return { ...doc, nodes, updatedAt: new Date().toISOString() };
}

export function cloneNode(node: DesignNode): DesignNode {
  const copy = structuredClone(node);
  copy.id = newId();
  copy.name = `${node.name} copy`.slice(0, 80);
  if (copy.type === "group") {
    copy.children = copy.children.map((child) => {
      const cloned = structuredClone(child);
      cloned.id = newId();
      return cloned;
    });
  }
  return copy;
}

export function duplicateNodes(doc: DesignDocument, ids: string[]): DesignDocument {
  return pasteNodes(doc, flatten(doc.nodes).filter((node) => ids.includes(node.id)));
}

export function pasteNodes(doc: DesignDocument, sources: DesignNode[]): DesignDocument {
  if (!sources.length) return doc;
  const copies = sources.map((node) => {
    const copy = cloneNode(node);
    return { ...copy, x: copy.x + 24, y: copy.y + 24 };
  });
  const problem = limitError(doc, copies.flatMap((c) => (c.type === "group" ? c.children : [c])));
  if (problem) throw new Error(problem);
  return { ...doc, nodes: [...doc.nodes, ...copies], updatedAt: new Date().toISOString() };
}

export function groupNodes(doc: DesignDocument, ids: string[]): DesignDocument {
  if (ids.length < 2) return doc;
  const selected = doc.nodes.filter((node) => ids.includes(node.id));
  if (selected.length < 2 || selected.some((node) => node.type === "group" || node.locked)) return doc;
  const minX = Math.min(...selected.map((node) => node.x));
  const minY = Math.min(...selected.map((node) => node.y));
  const children = selected.map((node) => ({ ...node, x: node.x - minX, y: node.y - minY })) as ShapeNode[];
  const group: DesignNode = {
    id: newId("g"),
    name: "Group",
    visible: true,
    locked: false,
    x: minX,
    y: minY,
    rotation: 0,
    opacity: 1,
    fill: "transparent",
    stroke: "transparent",
    strokeWidth: 0,
    type: "group",
    children,
  };
  return {
    ...doc,
    nodes: [...doc.nodes.filter((node) => !ids.includes(node.id)), group],
    updatedAt: new Date().toISOString(),
  };
}

export function ungroupNode(doc: DesignDocument, id: string): DesignDocument {
  const group = doc.nodes.find((node) => node.id === id);
  if (!group || group.type !== "group") return doc;
  return {
    ...doc,
    nodes: [
      ...doc.nodes.filter((node) => node.id !== id),
      ...group.children.map((child) => ({ ...child, x: child.x + group.x, y: child.y + group.y })),
    ],
    updatedAt: new Date().toISOString(),
  };
}

export type Bounds = { x: number; y: number; width: number; height: number };

export function boundsOf(node: DesignNode): Bounds {
  if (node.type === "rect" || node.type === "ellipse" || node.type === "image" || node.type === "text") {
    return { x: node.x, y: node.y, width: node.width, height: node.type === "text" ? node.fontSize * 1.35 : node.height };
  }
  if ("points" in node && node.points.length >= 2) {
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i + 1 < node.points.length; i += 2) {
      xs.push(node.points[i] ?? 0);
      ys.push(node.points[i + 1] ?? 0);
    }
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    return {
      x: node.x + minX,
      y: node.y + minY,
      width: Math.max(1, Math.max(...xs) - minX),
      height: Math.max(1, Math.max(...ys) - minY),
    };
  }
  if (node.type === "group") {
    const boxes = node.children.map((child) => boundsOf(child));
    const minX = Math.min(0, ...boxes.map((b) => b.x));
    const minY = Math.min(0, ...boxes.map((b) => b.y));
    return {
      x: minX + node.x,
      y: minY + node.y,
      width: Math.max(1, Math.max(...boxes.map((b) => b.x + b.width)) - minX),
      height: Math.max(1, Math.max(...boxes.map((b) => b.y + b.height)) - minY),
    };
  }
  return { x: node.x, y: node.y, width: 1, height: 1 };
}

export function documentBounds(doc: DesignDocument): Bounds | null {
  if (doc.nodes.length === 0) return null;
  const boxes = doc.nodes.filter((n) => n.visible).map(boundsOf);
  if (boxes.length === 0) return null;
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map((b) => b.x + b.width)) - x,
    height: Math.max(...boxes.map((b) => b.y + b.height)) - y,
  };
}

export type Transform = { x: number; y: number; scaleX: number; scaleY: number; rotation: number };

/** Konva reports a scaled node; fold the scale into dimensions then reset it. */
export function applyTransform(node: DesignNode, t: Transform): DesignNode {
  const sx = t.scaleX || 1;
  const sy = t.scaleY || 1;
  const base = { ...node, x: t.x, y: t.y, rotation: t.rotation };
  if (node.type === "rect" || node.type === "ellipse" || node.type === "image") {
    return { ...base, width: Math.max(1, node.width * sx), height: Math.max(1, node.height * sy) } as DesignNode;
  }
  if (node.type === "text") {
    return { ...base, fontSize: Math.max(6, node.fontSize * sy), width: Math.max(10, node.width * sx) } as DesignNode;
  }
  if ("points" in node) {
    const points = node.points.map((value, i) => (i % 2 === 0 ? value * sx : value * sy));
    return { ...base, points } as DesignNode;
  }
  return base as DesignNode;
}

export function nudge(doc: DesignDocument, ids: string[], dx: number, dy: number): DesignDocument {
  const set = new Set(ids);
  return {
    ...doc,
    nodes: doc.nodes.map((node) => {
      if (node.locked) return node;
      if (set.has(node.id)) return { ...node, x: node.x + dx, y: node.y + dy };
      if (node.type !== "group") return node;
      const children = node.children.map((child) =>
        !child.locked && set.has(child.id) ? { ...child, x: child.x + dx, y: child.y + dy } : child,
      );
      return { ...node, children };
    }),
    updatedAt: new Date().toISOString(),
  };
}

export type AlignMode = "left" | "center" | "right" | "top" | "middle" | "bottom";

export function alignNodes(doc: DesignDocument, ids: string[], mode: AlignMode): DesignDocument {
  const selected = flatten(doc.nodes).filter((node) => ids.includes(node.id) && !node.locked);
  if (selected.length < 2) return doc;
  const boxes = selected.map((node) => ({ node, box: boundsOf(node) }));
  const horizontal = mode === "left" || mode === "center" || mode === "right";
  const min = horizontal
    ? Math.min(...boxes.map((b) => b.box.x))
    : Math.min(...boxes.map((b) => b.box.y));
  const max = horizontal
    ? Math.max(...boxes.map((b) => b.box.x + b.box.width))
    : Math.max(...boxes.map((b) => b.box.y + b.box.height));
  return boxes.reduce((next, { node, box }) => {
    const pos = mode === "left" || mode === "top" ? min : mode === "right" || mode === "bottom" ? max - (horizontal ? box.width : box.height) : (min + max) / 2 - (horizontal ? box.width : box.height) / 2;
    return updateNode(next, node.id, horizontal ? { x: node.x + pos - box.x } : { y: node.y + pos - box.y });
  }, doc);
}

export function distributeNodes(doc: DesignDocument, ids: string[], axis: "x" | "y"): DesignDocument {
  const selected = flatten(doc.nodes).filter((node) => ids.includes(node.id) && !node.locked);
  if (selected.length < 3) return doc;
  const boxes = selected
    .map((node) => ({ node, box: boundsOf(node) }))
    .sort((a, b) => (axis === "x" ? a.box.x - b.box.x : a.box.y - b.box.y));
  const first = boxes[0];
  const last = boxes[boxes.length - 1];
  if (!first || !last) return doc;
  const start = axis === "x" ? first.box.x : first.box.y;
  const end = axis === "x" ? last.box.x + last.box.width : last.box.y + last.box.height;
  const span = boxes.reduce((sum, b) => sum + (axis === "x" ? b.box.width : b.box.height), 0);
  const gap = (end - start - span) / (boxes.length - 1);
  let cursor = start;
  return boxes.reduce((next, { node, box }) => {
    const result = updateNode(
      next,
      node.id,
      axis === "x" ? { x: node.x + cursor - box.x } : { y: node.y + cursor - box.y },
    );
    cursor += (axis === "x" ? box.width : box.height) + gap;
    return result;
  }, doc);
}

/**
 * Re-fit an existing design when the printable area changes (product switch)
 * or the zone changes. Node coordinates are scaled proportionally so no work
 * is lost; the document keeps its own id so drafts stay keyed to the design.
 */
export function refitDocument(doc: DesignDocument, width: number, height: number, zone?: string): DesignDocument {
  const sx = width / doc.width;
  const sy = height / doc.height;
  const scale = (node: DesignNode): DesignNode => {
    const base = { ...node, x: node.x * sx, y: node.y * sy };
    if (node.type === "rect" || node.type === "ellipse" || node.type === "image") {
      return { ...base, width: node.width * sx, height: node.height * sy } as DesignNode;
    }
    if (node.type === "text") {
      return { ...base, width: node.width * sx, fontSize: node.fontSize * sy } as DesignNode;
    }
    if ("points" in base) {
      return {
        ...base,
        points: base.points.map((value, i) => (i % 2 === 0 ? value * sx : value * sy)),
      } as DesignNode;
    }
    if (base.type === "group") {
      return { ...base, children: base.children.map((c) => scale(c)) as ShapeNode[] } as DesignNode;
    }
    return base as DesignNode;
  };
  return {
    ...doc,
    width,
    height,
    zone: zone ?? doc.zone,
    nodes: doc.nodes.map(scale),
    updatedAt: new Date().toISOString(),
  };
}

/** Defensive read: unknown versions or tampered nodes become null, never a crash. */
export function parseDocument(raw: unknown): DesignDocument | null {
  const parsed = designDocumentSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}
