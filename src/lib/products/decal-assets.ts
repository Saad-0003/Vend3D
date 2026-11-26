/**
 * Uploaded decal artwork, keyed by product slug and decal name.
 *
 * Blob URLs cannot survive a reload, so the artwork is also kept as a data URL
 * in localStorage (quota-capped and write-safe). The persisted configuration
 * still holds only the decal's settings; reopening a cart line or saved design
 * restores the artwork by name, which is what makes the round trip lossless.
 */
export type DecalAsset = { url: string; name: string; mime: string; dataUrl?: string };

type PersistedDecal = { dataUrl: string; mime: string };

const assets = new Map<string, DecalAsset>();
const STORAGE_KEY = "vend3d-decal-assets";
/** localStorage is shared with cart/designs/orders — leave headroom. */
const MAX_TOTAL_BYTES = 4 * 1024 * 1024;
const MAX_ENTRIES = 8;

function readPersisted(): Record<string, PersistedDecal> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, PersistedDecal>) : {};
  } catch {
    return {};
  }
}

function persist(key: string, asset: DecalAsset): void {
  if (!asset.dataUrl || typeof window === "undefined") return;
  const current = readPersisted();
  current[key] = { dataUrl: asset.dataUrl, mime: asset.mime };
  const entries = Object.entries(current);
  const kept = entries.slice(-MAX_ENTRIES);
  let total = kept.reduce((sum, [, value]) => sum + value.dataUrl.length, 0);
  const bounded: Record<string, PersistedDecal> = {};
  for (const [entryKey, value] of kept.reverse()) {
    if (total <= MAX_TOTAL_BYTES || entryKey === key) bounded[entryKey] = value;
    else total -= value.dataUrl.length;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bounded));
  } catch {
    // An oversized or full quota must never fail an upload that already worked.
  }
}

export function getDecalAsset(slug: string, name?: string): DecalAsset | undefined {
  // A persisted data URL is stable across reloads; prefer it when the caller
  // names the decal it wants (studio, cart reopen, saved design).
  if (name && typeof window !== "undefined") {
    const saved = readPersisted()[`${slug}:${name}`];
    if (saved) return { url: saved.dataUrl, name, mime: saved.mime, dataUrl: saved.dataUrl };
  }
  const live = assets.get(slug);
  if (!live) return undefined;
  return !name || live.name === name ? live : undefined;
}

/** Persist bytes without swapping the live (already displayed) object URL. */
export function rememberDecalAsset(slug: string, name: string, dataUrl: string, mime: string): void {
  persist(`${slug}:${name}`, { url: dataUrl, name, mime, dataUrl });
}

export function setDecalAsset(slug: string, asset: DecalAsset): void {
  const previous = assets.get(slug);
  if (previous && previous.url.startsWith("blob:") && previous.url !== asset.url) {
    URL.revokeObjectURL(previous.url);
  }
  assets.set(slug, asset);
  persist(`${slug}:${asset.name}`, asset);
}

export function clearDecalAsset(slug: string): void {
  const previous = assets.get(slug);
  if (previous?.url.startsWith("blob:")) URL.revokeObjectURL(previous.url);
  assets.delete(slug);
  if (typeof window === "undefined") return;
  const current = readPersisted();
  for (const key of Object.keys(current)) {
    if (key.startsWith(`${slug}:`)) delete current[key];
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Best-effort cleanup; a stale entry is harmless and capped by `persist`.
  }
}
