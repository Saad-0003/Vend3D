import { EDITOR_LIMITS } from "@/lib/svg-editor/types";
import { sanitizeSvg, validateImageFile } from "@/lib/svg-editor/sanitize";

export type ImportedImage = { src: string; width: number; height: number; name: string };

function utf8ToBase64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function svgSize(svg: string): { width: number; height: number } {
  if (typeof DOMParser === "undefined") return { width: 256, height: 256 };
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  const root = doc.documentElement;
  const read = (name: string) => Number.parseFloat(root.getAttribute(name) ?? "") || 0;
  const width = read("width");
  const height = read("height");
  const viewBox = root.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number) ?? [];
  const vbWidth = viewBox[2] ?? 0;
  const vbHeight = viewBox[3] ?? 0;
  const ratio = vbWidth > 0 && vbHeight > 0 ? vbHeight / vbWidth : 1;
  return {
    width: Math.min(512, Math.max(1, width || vbWidth || 256)),
    height: Math.min(512, Math.max(1, height || (width ? width * ratio : vbHeight) || 256)),
  };
}

/** Load a bitmap from a File, downscaling oversized images before embedding. */
function loadBitmap(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That image is corrupt or unreadable. Try a different PNG or JPG."));
    };
    image.src = url;
  });
}

/**
 * Embed an imported image as a data URI. Raster images are capped at 2048 px on
 * their longest side so a phone photo cannot blow the texture budget; SVG input
 * is sanitised before it is embedded and never keeps a script or external ref.
 */
export async function importImage(file: File): Promise<ImportedImage> {
  const problem = validateImageFile(file);
  if (problem) throw new Error(problem);
  const name = file.name.slice(0, 80);

  if (file.type === "image/svg+xml") {
    const clean = sanitizeSvg(await file.text());
    const { width, height } = svgSize(clean);
    return { src: `data:image/svg+xml;base64,${utf8ToBase64(clean)}`, width, height, name };
  }

  const image = await loadBitmap(file);
  const naturalWidth = image.naturalWidth || image.width;
  const naturalHeight = image.naturalHeight || image.height;
  if (!naturalWidth || !naturalHeight) throw new Error("That image is empty. Try a different PNG or JPG.");
  const scale = Math.min(1, EDITOR_LIMITS.texturePx / Math.max(naturalWidth, naturalHeight));
  const width = Math.max(1, Math.round(naturalWidth * scale));
  const height = Math.max(1, Math.round(naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Image import needs a browser canvas. Try a current browser.");
  ctx.drawImage(image, 0, 0, width, height);
  return { src: canvas.toDataURL("image/png"), width, height, name };
}
