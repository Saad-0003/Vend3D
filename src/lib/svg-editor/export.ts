import { loadFont } from "@/lib/svg-editor/fonts";
import { boundsOf, flatten, type Bounds } from "@/lib/svg-editor/model";
import { sanitizeSvg } from "@/lib/svg-editor/sanitize";
import {
  EDITOR_LIMITS,
  type DesignDocument,
  type DesignNode,
  type FontId,
  type ShapeNode,
} from "@/lib/svg-editor/types";

const num = (value: number) => String(Math.round(value * 100) / 100);
const esc = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Printable area dimensions in document pixels, preserving the zone ratio. */
export function sizeForZone(maxSize: [number, number]): { width: number; height: number } {
  const [w, h] = maxSize;
  const ratio = h / Math.max(0.0001, w);
  return w >= h
    ? { width: 1024, height: Math.max(256, Math.round(1024 * ratio)) }
    : { width: Math.max(256, Math.round(1024 / ratio)), height: 1024 };
}

/** Safe zone / bleed guide: artwork inside this inset is guaranteed to print. */
export function safeInset(doc: DesignDocument): number {
  return Math.round(Math.min(doc.width, doc.height) * 0.06);
}

export function safeRect(doc: DesignDocument): Bounds {
  const inset = safeInset(doc);
  return { x: inset, y: inset, width: doc.width - inset * 2, height: doc.height - inset * 2 };
}

export function isOutsidePrintable(doc: DesignDocument): boolean {
  const nodes = flatten(doc.nodes).filter((node) => node.visible);
  if (nodes.length === 0) return false;
  const boxes = nodes.map(boundsOf);
  return boxes.some(
    (b) => b.x < safeRect(doc).x || b.y < safeRect(doc).y ||
      b.x + b.width > safeRect(doc).x + safeRect(doc).width ||
      b.y + b.height > safeRect(doc).y + safeRect(doc).height,
  );
}

function intrinsicSize(src: string): { width: number; height: number } | null {
  const match = /^data:image\/(png|svg\+xml);base64,([A-Za-z0-9+/=]+)$/i.exec(src.trim());
  if (!match) return null;
  try {
    const binary = atob(match[2] ?? "");
    if (match[1] === "png") {
      const view = new DataView(
        Uint8Array.from(binary, (char) => char.charCodeAt(0)).buffer,
      );
      if (view.byteLength < 24) return null;
      return { width: view.getUint32(16), height: view.getUint32(20) };
    }
    const xml = new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
    const doc = new DOMParser().parseFromString(xml, "image/svg+xml");
    const width = Number.parseFloat(doc.documentElement.getAttribute("width") ?? "0");
    const height = Number.parseFloat(doc.documentElement.getAttribute("height") ?? "0");
    return width && height ? { width, height } : null;
  } catch {
    return null;
  }
}

/** Inline warnings shown next to the Apply button; never block saving a draft. */
export function printWarnings(doc: DesignDocument): string[] {
  const warnings: string[] = [];
  if (isOutsidePrintable(doc)) {
    warnings.push("Part of your design sits outside the safe print area. It will be clipped before printing.");
  }
  const small = flatten(doc.nodes).some((node) => {
    if (node.type !== "image") return false;
    const size = intrinsicSize(node.src);
    return size !== null && node.width > size.width * 0.9;
  });
  if (small) {
    warnings.push("An imported image is below the 300 DPI print target and may look soft on the product.");
  }
  return warnings;
}

function nodeTransform(node: DesignNode): string {
  const box = boundsOf(node);
  const cx = node.type === "group" ? 0 : box.x + box.width / 2 - node.x;
  const cy = node.type === "group" ? 0 : box.y + box.height / 2 - node.y;
  return node.rotation
    ? ` transform="rotate(${num(node.rotation)} ${num(cx)} ${num(cy)})"`
    : "";
}

function commonAttrs(node: DesignNode): string {
  return ` opacity="${num(node.opacity)}"${nodeTransform(node)}`;
}

function pointsAttr(points: number[]): string {
  const out: string[] = [];
  for (let i = 0; i + 1 < points.length; i += 2) out.push(`${num(points[i] ?? 0)},${num(points[i + 1] ?? 0)}`);
  return out.join(" ");
}

function shapeMarkup(node: ShapeNode, inlineFont: string | null): string {
  const style = `fill="${esc(node.fill)}" stroke="${esc(node.stroke)}" stroke-width="${num(node.strokeWidth)}"${commonAttrs(node)}`;
  switch (node.type) {
    case "rect":
      return `<rect x="0" y="0" width="${num(node.width)}" height="${num(node.height)}" rx="${num(node.cornerRadius)}" ${style}/>`;
    case "ellipse":
      return `<ellipse cx="${num(node.width / 2)}" cy="${num(node.height / 2)}" rx="${num(node.width / 2)}" ry="${num(node.height / 2)}" ${style}/>`;
    case "polygon":
      return `<polygon points="${pointsAttr(node.points)}" ${style}/>`;
    case "line":
      return `<polyline points="${pointsAttr(node.points)}" fill="none" stroke="${esc(node.stroke)}" stroke-width="${num(node.strokeWidth)}"${commonAttrs(node)}/>`;
    case "path": {
      const points = node.points;
      if (points.length < 4) return "";
      const d = points
        .reduce<string[]>((acc, value, i) => {
          if (i % 2 === 0) acc.push(`${i === 0 ? "M" : "L"}${num(value)}`);
          else acc[acc.length - 1] = `${acc[acc.length - 1]} ${num(value)}`;
          return acc;
        }, [])
        .join(" ") + (node.closed ? " Z" : "");
      return `<path d="${d}" fill="${node.closed ? esc(node.fill) : "none"}" stroke="${esc(node.stroke)}" stroke-width="${num(node.strokeWidth)}"${commonAttrs(node)}/>`;
    }
    case "freehand":
      return `<polyline points="${pointsAttr(node.points)}" fill="none" stroke="${esc(node.stroke)}" stroke-width="${num(node.strokeWidth)}" stroke-linecap="round" stroke-linejoin="round"${commonAttrs(node)}/>`;
    case "image":
      return `<image x="0" y="0" width="${num(node.width)}" height="${num(node.height)}" preserveAspectRatio="xMidYMid meet" href="${esc(node.src)}"${commonAttrs(node)}/>`;
    case "text": {
      const attrs = `fill="${esc(node.fill)}" font-size="${num(node.fontSize)}" font-family="${esc(inlineFont ?? "sans-serif")}" font-weight="${node.fontStyle === "bold" ? 700 : 400}" text-anchor="${node.align}"${commonAttrs(node)}`;
      if (inlineFont) return `<text x="${num(node.align === "center" ? node.width / 2 : node.align === "right" ? node.width : 0)}" y="${num(node.fontSize)}" ${attrs}>${esc(node.text)}</text>`;
      return node.text
        .split("\n")
        .map((line, i) => `<text x="${num(node.align === "center" ? node.width / 2 : node.align === "right" ? node.width : 0)}" y="${num(node.fontSize * (1 + i * 1.2))}" ${attrs}>${esc(line)}</text>`)
        .join("");
    }
  }
}

async function textToPath(node: Extract<ShapeNode, { type: "text" }>): Promise<string | null> {
  const font = await loadFont(node.fontFamily as FontId, node.fontStyle === "bold");
  if (!font) return null;
  const paths: string[] = [];
  node.text.split("\n").forEach((line, i) => {
    if (!line.trim()) return;
    const width = font.getAdvanceWidth(line, node.fontSize);
    const x = node.align === "center" ? -width / 2 : node.align === "right" ? -width : 0;
    const path = font.getPath(line, x, node.fontSize * (1 + i * 1.2), node.fontSize);
    paths.push(path.toPathData(2));
  });
  if (paths.length === 0) return "";
  return `<path d="${paths.join(" ")}" fill="${esc(node.fill)}"${commonAttrs(node)}/>`;
}

async function nodeMarkup(node: DesignNode): Promise<string> {
  if (node.type === "group") {
    const children = (await Promise.all(node.children.map(nodeMarkup))).join("");
    return `<g transform="translate(${num(node.x)} ${num(node.y)}) rotate(${num(node.rotation)})" opacity="${num(node.opacity)}">${children}</g>`;
  }
  if (!node.visible) return "";
  // The wrapper owns position, rotation and opacity; children own only shape.
  const wrapped = { ...node, x: 0, y: 0, rotation: 0, opacity: 1 };
  let body: string;
  if (node.type === "text") {
    body = (await textToPath(wrapped as Extract<ShapeNode, { type: "text" }>)) ?? shapeMarkup(wrapped, "sans-serif");
  } else {
    body = shapeMarkup(wrapped, null);
  }
  const box = boundsOf(node);
  const cx = box.x + box.width / 2 - node.x;
  const cy = box.y + box.height / 2 - node.y;
  const rotation = node.rotation ? ` rotate(${num(node.rotation)} ${num(cx)} ${num(cy)})` : "";
  return `<g transform="translate(${num(node.x)} ${num(node.y)})${rotation}" opacity="${num(node.opacity)}">${body}</g>`;
}

export type ExportResult = { svg: string; fontsMissing: boolean };

/**
 * Export a clean SVG. Text is outlined with the bundled fonts; if a font is
 * unavailable the export falls back to a system-font <text> and reports it,
 * rather than silently rendering differently on another device.
 */
export async function documentToSvg(
  doc: DesignDocument,
  options: { texture?: boolean } = {},
): Promise<ExportResult> {
  const fontsMissing = (await Promise.all(
    flatten(doc.nodes)
      .filter((node) => node.type === "text")
      .map(async (node) => (await loadFont((node as Extract<ShapeNode, { type: "text" }>).fontFamily as FontId)) === null),
  )).some(Boolean);

  const pieces = await Promise.all(doc.nodes.map(nodeMarkup));
  const safe = safeRect(doc);
  const width = options.texture ? EDITOR_LIMITS.texturePx : doc.width;
  const height = options.texture ? EDITOR_LIMITS.texturePx : doc.height;
  const body = pieces.join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${num(doc.width)} ${num(doc.height)}" preserveAspectRatio="xMidYMid meet">` +
    `<defs><clipPath id="print-safe"><rect x="${num(safe.x)}" y="${num(safe.y)}" width="${num(safe.width)}" height="${num(safe.height)}"/></clipPath></defs>` +
    `<g clip-path="url(#print-safe)">${body}</g></svg>`;
  return { svg: sanitizeSvg(svg), fontsMissing };
}

/** The 2048² power-of-two texture keeps transparency and avoids NPOT seams. */
export function rasterizeSvg(svg: string, size: number = EDITOR_LIMITS.texturePx): Promise<string> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Texture preview needs a browser canvas. Try a current browser."));
        return;
      }
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(image, 0, 0, size, size);
      resolve(canvas.toDataURL("image/png"));
    };
    image.onerror = () => reject(new Error("The design preview could not be generated. Try a simpler design."));
    image.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
  });
}
