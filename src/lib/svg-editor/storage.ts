import { useAuthStore } from "@/stores/auth-store";
import { parseDocument } from "@/lib/svg-editor/model";
import type { DesignDocument } from "@/lib/svg-editor/types";

/**
 * Local drafts and saved designs, keyed per product and design. Mirrors the
 * static/localStorage seam used by the cart and design library (D-098): no new
 * backend, no server action, and quota errors degrade to an in-memory session.
 */

function scope(key: string) {
  return `vend3d-svg-editor:${useAuthStore.getState().user?.id ?? "guest"}:${key}`;
}
const DRAFTS_INDEX = () => scope("drafts");
const DRAFT_KEY = (slug: string, id: string) => scope(`draft:${slug}:${id}`);
const DESIGNS_KEY = (slug: string) => scope(`designs:${slug}`);
const MAX_SAVED = 30;

export type SavedSvgDesign = {
  id: string;
  slug: string;
  zone: string;
  name: string;
  document: DesignDocument;
  thumbnail?: string;
  updatedAt: string;
};

function read(key: string): unknown {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Returns null on success or a short, actionable message on quota failure. */
export function write(key: string, value: unknown): string | null {
  if (typeof window === "undefined") return null;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return null;
  } catch {
    return "Browser storage is full. Your design is still open — download an SVG to keep a copy.";
  }
}

export function saveDraft(slug: string, document: DesignDocument): string | null {
  const error = write(DRAFT_KEY(slug, document.id), document);
  if (error) return error;
  const index = (read(DRAFTS_INDEX()) as Record<string, string> | null) ?? {};
  index[slug] = document.id;
  return write(DRAFTS_INDEX(), index);
}

export function loadLatestDraft(slug: string): DesignDocument | null {
  const index = read(DRAFTS_INDEX()) as Record<string, string> | null;
  const id = index?.[slug];
  if (!id) return null;
  return parseDocument(read(DRAFT_KEY(slug, id)));
}

export function clearDraft(slug: string, id: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DRAFT_KEY(slug, id));
    const index = (read(DRAFTS_INDEX()) as Record<string, string> | null) ?? {};
    if (index[slug] === id) {
      delete index[slug];
      window.localStorage.setItem(DRAFTS_INDEX(), JSON.stringify(index));
    }
  } catch {
    // Best effort: a stale draft is overwritten by the next autosave.
  }
}

export function listDesigns(slug: string): SavedSvgDesign[] {
  const raw = read(DESIGNS_KEY(slug));
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item): SavedSvgDesign[] => {
    const record = item as Partial<SavedSvgDesign>;
    const document = parseDocument(record.document);
    if (!document || typeof record.id !== "string" || typeof record.name !== "string") return [];
    return [{
      id: record.id,
      slug,
      zone: typeof record.zone === "string" ? record.zone : document.zone,
      name: record.name,
      document,
      thumbnail: typeof record.thumbnail === "string" ? record.thumbnail : undefined,
      updatedAt: typeof record.updatedAt === "string" ? record.updatedAt : document.updatedAt,
    }];
  }).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function saveDesign(design: SavedSvgDesign): string | null {
  const designs = listDesigns(design.slug).filter((item) => item.id !== design.id);
  return write(DESIGNS_KEY(design.slug), [design, ...designs].slice(0, MAX_SAVED));
}

export function removeDesign(slug: string, id: string): string | null {
  return write(DESIGNS_KEY(slug), listDesigns(slug).filter((item) => item.id !== id));
}
