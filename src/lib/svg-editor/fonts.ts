import * as opentype from "opentype.js";

import { EDITABLE_FONTS, type FontId } from "@/lib/svg-editor/types";

/**
 * The curated, Google-safe font list. Static open-source TTF files ship in
 * public/fonts/editor so export is offline-safe and identical on every device.
 * Fonts are loaded (and cached) before any text is converted to paths.
 */
const cache = new Map<string, opentype.Font | null>();
const pending = new Map<string, Promise<opentype.Font | null>>();

export function fontDescriptor(id: string) {
  return EDITABLE_FONTS.find((f) => f.id === id) ?? EDITABLE_FONTS[0];
}

export async function loadFont(id: FontId, bold = false): Promise<opentype.Font | null> {
  const descriptor = fontDescriptor(id);
  const file = (bold && "bold" in descriptor && descriptor.bold ? descriptor.bold : descriptor.file) as string;
  const key = `${descriptor.id}:${file}`;
  if (cache.has(key)) return cache.get(key) ?? null;
  const existing = pending.get(key);
  if (existing) return existing;

  const task = (async () => {
    try {
      const response = await fetch(`/fonts/editor/${encodeURIComponent(file)}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const font = opentype.parse(await response.arrayBuffer());
      cache.set(key, font);
      return font;
    } catch {
      // A missing/broken font must not break export: the caller falls back to
      // a system-font <text> element and tells the shopper once.
      cache.set(key, null);
      return null;
    } finally {
      pending.delete(key);
    }
  })();
  pending.set(key, task);
  return task;
}

/** Warm the whole curated list so the first export never stalls on a fetch. */
export async function prefetchFonts(): Promise<void> {
  await Promise.all(
    EDITABLE_FONTS.flatMap((font) => [
      loadFont(font.id),
      ...("bold" in font && font.bold ? [loadFont(font.id, true)] : []),
    ]),
  );
}

export function fontCss(id: string): string {
  return fontDescriptor(id).css;
}
