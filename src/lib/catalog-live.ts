import { products as staticProducts, type Material, type Product } from "@/lib/catalog";
import type { ServerProduct } from "@/lib/catalog-server";
import { getProductConfig, type ProductConfig } from "@/lib/products/config";

/**
 * Storefront-facing view of the catalog (D-107/D-109). Deliberately does NOT
 * import the admin zod schemas or `catalog-ops`: those are admin-only and were
 * inflating the storefront initial bundle. Records are parsed defensively here.
 */

export const ADMIN_PRODUCTS_STORAGE_KEY = "vend3d-admin-products";
export const CATALOG_CHANGED_EVENT = "vend3d:catalog-changed";

type StorageLike = Pick<Storage, "getItem">;

export type LiveCatalog = {
  products: Product[];
  localOverrides?: string[];
  configured?: string[];
  configs: Record<string, ProductConfig>;
};

type LiveRecord = {
  id: string;
  name: string;
  description: string;
  category: Product["category"];
  priceCents: number;
  status: string;
  updatedAt: string;
  parts: { id: string; label: string; color: string; meshNames?: string[]; finishable?: boolean; gloss?: [number, number] }[];
  decalZones: { id: string; label: string; partId: string }[];
  engraveEnabled: boolean;
  modelUrl?: string;
  image?: string;
};

function browserStorage(): StorageLike | null {
  return typeof window === "undefined" ? null : window.localStorage;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseRecord(value: unknown): LiveRecord | null {
  if (!isRecord(value)) return null;
  const { id, name, description, category, priceCents, status, updatedAt } = value;
  if (
    typeof id !== "string" || !id ||
    typeof name !== "string" ||
    typeof description !== "string" ||
    !["Apparel", "Drinkware", "Headwear", "Bottle"].includes(String(category)) ||
    typeof priceCents !== "number" || !Number.isInteger(priceCents) ||
    typeof status !== "string" ||
    typeof updatedAt !== "string"
  ) return null;

  const parts = Array.isArray(value.parts)
    ? value.parts.flatMap((part) => {
        if (!isRecord(part) || typeof part.id !== "string" || typeof part.label !== "string") return [];
        return [{ id: part.id, label: part.label, color: typeof part.color === "string" ? part.color : "#c6f135" }];
      })
    : [];
  if (parts.length === 0) return null;
  const decalZones = Array.isArray(value.decalZones)
    ? value.decalZones.flatMap((zone) => {
        if (!isRecord(zone) || typeof zone.id !== "string" || typeof zone.label !== "string") return [];
        return [{ id: zone.id, label: zone.label, partId: typeof zone.partId === "string" ? zone.partId : parts[0]!.id }];
      })
    : [];
  const model = isRecord(value.model) && typeof value.model.dataUrl === "string" ? value.model.dataUrl : undefined;
  const card = isRecord(value.cardImage) && typeof value.cardImage.dataUrl === "string" ? value.cardImage.dataUrl : undefined;
  const image = card ?? (typeof value.fallbackImage === "string" ? value.fallbackImage : undefined);

  return {
    id,
    name,
    description,
    category: (category === "Bottle" ? "Drinkware" : category) as Product["category"],
    priceCents,
    status,
    updatedAt,
    parts,
    decalZones,
    engraveEnabled: value.engraveEnabled === true,
    modelUrl: model,
    image,
  };
}

/** Same lenient gate as before: a corrupt record is dropped, not rendered. */
export function readAdminRecords(storage: StorageLike | null = browserStorage()): LiveRecord[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(ADMIN_PRODUCTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    const records = (parsed as { state?: { records?: unknown[] } } | null)?.state?.records;
    if (!Array.isArray(records)) return [];
    return records.flatMap((record) => {
      const result = parseRecord(record);
      return result ? [result] : [];
    });
  } catch {
    return [];
  }
}

export function notifyCatalogChanged(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CATALOG_CHANGED_EVENT));
}

const MATERIAL_BY_CATEGORY: Record<Product["category"], Material> = {
  Apparel: "Combed cotton",
  Drinkware: "Glazed ceramic",
  Headwear: "Cotton twill",
};

const IMAGE_BY_CATEGORY: Record<Product["category"], string> = {
  Apparel: "/products/heavyweight-boxy-tee.png",
  Drinkware: "/products/luna-glazed-mug.png",
  Headwear: "/products/structured-6-panel-cap.png",
};

function toProduct(record: LiveRecord, overridden: boolean): Product {
  const base = staticProducts.find((product) => product.id === record.id);
  if (base && !overridden) return base;
  return {
    id: record.id,
    name: record.name,
    priceCents: record.priceCents,
    category: record.category,
    material: base?.material ?? MATERIAL_BY_CATEGORY[record.category],
    rating: base?.rating ?? 5,
    image: record.image ?? IMAGE_BY_CATEGORY[record.category],
    releasedAt: base?.releasedAt ?? record.updatedAt,
    colorways: record.parts.slice(0, 1).map((part) => ({ name: part.label, hex: part.color })),
  };
}

/** Admin-created configs without importing the admin-only schema/catalog-ops. */
function buildConfig(record: LiveRecord): ProductConfig {
  const bundled = getProductConfig(record.id);
  const parts = record.parts.map((part) => ({
    id: part.id,
    label: part.label,
    meshNames: part.meshNames?.length ? part.meshNames : [part.id],
    swatches: [{ name: part.label, hex: part.color }, ...(bundled?.parts.find((p) => p.id === part.id)?.swatches.filter((s) => s.hex !== part.color && s.name !== part.label) ?? [])],
    allowCustomColor: true,
    finishable: part.finishable ?? false,
    glossRange: part.gloss ?? [0, 100] as [number, number],
  }));
  const zones = record.decalZones.map((zone) => ({
    id: zone.id,
    label: zone.label,
    partId: zone.partId,
    anchor: { position: [0, 0.2, 0.08] as [number, number, number], normal: [0, 0, 1] as [number, number, number] },
    maxSize: [0.9, 0.9] as [number, number],
    method: (record.category === "Apparel" ? "print" : record.category === "Headwear" ? "embroidery" : "etch") as "print" | "embroidery" | "etch",
  }));
  return {
    slug: record.id,
    name: record.name,
    description: record.description,
    priceCents: record.priceCents,
    category: record.category,
    placeholder: bundled?.placeholder ?? (record.category === "Apparel" ? "tee" : record.category === "Headwear" ? "cap" : "mug"),
    model: {
      credit: bundled?.model.credit,
      glb: record.modelUrl ?? bundled?.model.glb ?? "",
      scale: bundled?.model.scale ?? 1,
      cameraPresets: bundled?.model.cameraPresets ?? {
        front: [0, 0.3, 4], back: [0, 0.3, -4], side: [4, 0.3, 0], detail: [0.8, 0.6, 1.8],
      },
      autoRotateSpeed: 1,
      environment: "studio",
    },
    parts,
    decal: { enabled: zones.length > 0, zones },
    engrave: record.engraveEnabled
      ? {
          enabled: true,
          maxChars: 24,
          fonts: [{ id: "mono", label: "Mono", css: "monospace" }],
          zones: zones.map((zone) => ({ id: `engrave-${zone.partId}`, label: `Front (${zone.label})`, partId: zone.partId })),
        }
      : { enabled: false, maxChars: 0, fonts: [], zones: [] },
    extras: bundled?.extras ?? [],
    details: bundled?.details ?? {
      materials: "Added from the admin demo.",
      dimensions: "Not set yet.",
      care: "Not set yet.",
      productionTime: "Not set yet.",
      shipping: "Dispatched in 48 hours. Demo checkout only, no real charge is made.",
    },
  };
}

function recordFromServerRow(row: ServerProduct): LiveRecord {
  return {
    id: row.slug,
    name: row.name,
    description: row.description,
    category: row.category,
    priceCents: row.priceCents,
    status: "active",
    updatedAt: row.updatedAt,
    parts: row.zones.customization?.parts ?? (row.zones.parts ?? []).map((part) => ({ id: part, label: part, color: "#c6f135" })),
    decalZones: row.zones.customization?.decalZones ?? (row.zones.decalZones ?? []).map((zone) => ({ id: zone, label: zone, partId: row.zones.parts?.[0] ?? "body" })),
    engraveEnabled: row.zones.customization?.engraveEnabled ?? ((row.zones.engraveZones?.length ?? 0) > 0),
    modelUrl: row.modelUrl,
    image: row.image,
  };
}

/** Merges local records over the static catalog or supplied Postgres rows. */
function collect(records: LiveRecord[], rows?: ServerProduct[]): LiveCatalog {
  const storedIds = new Set(records.map((record) => record.id));
  const byId = new Map<string, LiveRecord>();
  if (rows) {
    for (const row of rows) byId.set(row.slug, recordFromServerRow(row));
  } else {
    for (const product of staticProducts) {
      byId.set(product.id, {
        id: product.id,
        name: product.name,
        description: getProductConfig(product.id)?.description ?? "",
        category: product.category,
        priceCents: product.priceCents,
        status: "active",
        updatedAt: product.releasedAt,
        parts: [{ id: "body", label: "Body", color: product.colorways[0]?.hex ?? "#c6f135" }],
        decalZones: [],
        engraveEnabled: false,
        image: product.image,
      });
    }
  }
  for (const record of records) byId.set(record.id, record);

  const products: Product[] = [];
  const configs: Record<string, ProductConfig> = {};
  for (const [id, record] of byId) {
    if (record.status !== "active") continue;
    const overridden = storedIds.has(id) || !!rows;
    products.push(toProduct(record, overridden));
    configs[id] = overridden ? buildConfig(record) : (getProductConfig(id) ?? buildConfig(record));
  }
  return { products, configs, localOverrides: [...storedIds] };
}

export function readLiveCatalog(storage: StorageLike | null = browserStorage()): LiveCatalog {
  return collect(readAdminRecords(storage));
}

export function readServerCatalog(rows: ServerProduct[]): LiveCatalog {
  return { ...collect([], rows), configured: rows.filter((row) => row.zones.customization).map((row) => row.slug) };
}

/** SSR/first-paint value: no browser storage yet, so the shipped catalog shows. */
export function staticCatalog(): LiveCatalog {
  return { products: staticProducts, configs: {} };
}

/** A successful server read supersedes all local mirrors, including archived slugs. */
export function mergeCatalogs(_local: LiveCatalog, server: LiveCatalog): LiveCatalog {
  const bySlug = new Map(server.products.map((product) => [product.id, product]));
  const configs = { ...server.configs };
  const overrides = new Set(server.configured);
  void _local;
  for (const [slug, product] of bySlug) {
    const bundled = getProductConfig(slug);
    const base = staticProducts.find((item) => item.id === slug);
    if (!bundled || !base || overrides.has(slug)) continue;
    // Seed rows carry identifiers only. Keep authored meshes, swatches and zones.
    bySlug.set(slug, { ...product, colorways: base.colorways });
    configs[slug] = {
      ...bundled,
      name: product.name,
      description: configs[slug]?.description || bundled.description,
      priceCents: product.priceCents,
    };
  }
  return { products: [...bySlug.values()], configs };
}
