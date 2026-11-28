/**
 * SVG sanitising at both ends of the editor.
 *
 * A whitelist (not a blacklist) is used: anything the editor does not emit is
 * dropped. This runs on imported SVG files, on every export, and again in the
 * studio before a design enters the upload pipeline, so a tampered localStorage
 * draft or pasted markup can never reach an <img>, a texture or a receipt.
 */

const ALLOWED_TAGS = new Set([
  "svg", "g", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon",
  "text", "tspan", "defs", "clippath", "mask", "lineargradient", "radialgradient",
  "stop", "title", "desc", "image", "symbol", "use",
]);

const SAFE_DATA_IMAGE = /^data:image\/(png|jpeg|jpg|gif|webp|svg\+xml);base64,[a-z0-9+/=\s]+$/i;
const DANGEROUS_VALUE = /javascript:|data:text\/html|vbscript:|@import|expression\s*\(|<script|on\w+\s*=/i;

function isInternalRef(value: string): boolean {
  return /^#[A-Za-z0-9_-]+$/.test(value.trim());
}

function safeAttribute(name: string, raw: string): boolean {
  const value = raw.trim();
  const attr = name.toLowerCase();
  if (attr.startsWith("on")) return false;
  if (["srcdoc", "src", "action", "formaction", "xlink:actuate"].includes(attr)) return false;
  if (attr === "style") return !/url\s*\(|@import|expression\s*\(/i.test(value);
  if (attr === "href" || attr.endsWith(":href") || attr === "xlink:href") {
    return isInternalRef(value) || SAFE_DATA_IMAGE.test(value);
  }
  if (attr === "filter" || attr === "clip-path" || attr === "mask" || attr === "fill" || attr === "stroke") {
    if (/url\s*\(/i.test(value)) return isInternalRef(value.replace(/^url\(\s*['"]?|['"]?\s*\)$/g, ""));
  }
  if (DANGEROUS_VALUE.test(value)) return false;
  // Any absolute/protocol-relative reference is external; the editor never emits one.
  if (/^(https?:)?\/\//i.test(value)) return false;
  if (/^data:/i.test(value)) return SAFE_DATA_IMAGE.test(value);
  return true;
}

function cleanElement(el: Element): void {
  for (const attr of Array.from(el.attributes)) {
    if (!safeAttribute(attr.name, attr.value)) el.removeAttribute(attr.name);
  }
  // <use>/<image> with no safe href are inert decorations, keep them harmless.
  for (const child of Array.from(el.childNodes)) {
    if (child.nodeType === Node.COMMENT_NODE || child.nodeType === Node.PROCESSING_INSTRUCTION_NODE) {
      el.removeChild(child);
    } else if (child.nodeType === Node.ELEMENT_NODE) {
      const childEl = child as Element;
      const tag = childEl.nodeName.toLowerCase().replace(/^.*:/, "");
      if (!ALLOWED_TAGS.has(tag)) {
        el.removeChild(child);
      } else {
        cleanElement(childEl);
      }
    }
  }
}

export function sanitizeSvg(input: string): string {
  if (typeof DOMParser === "undefined") {
    throw new Error("SVG editing needs a current browser (DOMParser is unavailable).");
  }
  const parsed = new DOMParser().parseFromString(input, "image/svg+xml");
  if (parsed.getElementsByTagName("parsererror").length > 0 || !parsed.documentElement) {
    throw new Error("That SVG could not be read. Export a clean SVG and try again.");
  }
  const root = parsed.documentElement;
  if (root.nodeName.toLowerCase().replace(/^.*:/, "") !== "svg") {
    throw new Error("That file is not an SVG image.");
  }
  cleanElement(root);
  // Namespace declarations are preserved by the parser/serializer. Re-setting
  // `xmlns` via setAttribute emits a duplicate declaration (hasAttribute does
  // not see XMLNS-namespace nodes) and the next parse fails.
  return new XMLSerializer().serializeToString(root);
}

export function isSafeDataImageUrl(value: string): boolean {
  return SAFE_DATA_IMAGE.test(value.trim());
}

/** Returns a friendly message for an unsafe or oversized file, else null. */
export function validateImageFile(file: File): string | null {
  const svg = /\.svg$/i.test(file.name) && file.type === "image/svg+xml";
  const raster = ["image/png", "image/jpeg"].includes(file.type) && /\.(png|jpe?g)$/i.test(file.name);
  if (!svg && !raster) return "Import failed: PNG/JPG/SVG under 2 MB only.";
  if (file.size > 2 * 1024 * 1024) return "Import failed: PNG/JPG/SVG under 2 MB only.";
  return null;
}
