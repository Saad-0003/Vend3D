import { describe, expect, it, vi } from "vitest";

import {
  ADMIN_PRODUCTS_STORAGE_KEY,
  CATALOG_CHANGED_EVENT,
  mergeCatalogs,
  notifyCatalogChanged,
  readLiveCatalog,
  readServerCatalog,
} from "@/lib/catalog-live";
import { createLocalCatalogAdminService } from "@/lib/admin/catalog-service";
import type { AdminProduct } from "@/lib/admin/product-schema";
import type { ServerProduct } from "@/lib/catalog-server";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
  };
}

const base: AdminProduct = {
  id: "custom-tee",
  slug: "custom-tee",
  name: "Custom Tee",
  description: "A storefront-only test blank",
  category: "Apparel",
  priceCents: 1999,
  status: "active",
  updatedAt: "2026-03-01T00:00:00.000Z",
  parts: [
    {
      id: "body",
      label: "Body",
      color: "#c6f135",
      meshNames: ["body"],
      finishable: false,
      gloss: [0, 100],
    },
  ],
  decalZones: [],
  engraveEnabled: false,
  fallbackImage: "/products/heavyweight-boxy-tee.png",
};

function seed(...records: AdminProduct[]) {
  const storage = memoryStorage();
  storage.setItem(ADMIN_PRODUCTS_STORAGE_KEY, JSON.stringify({ state: { records }, version: 0 }));
  return storage;
}

describe("readLiveCatalog (D-107)", () => {
  it("ships the static catalog when the browser has no overrides", () => {
    const { products, configs } = readLiveCatalog(memoryStorage());
    expect(products.map((p) => p.id)).toEqual([
      "heavyweight-boxy-tee",
      "luna-glazed-mug",
      "structured-6-panel-cap",
      "insulated-steel-bottle",
    ]);
    expect(configs["heavyweight-boxy-tee"]?.name).toBe("Heavyweight Boxy Tee");
  });

  it("adds an admin-created product with storefront fields and a studio config", () => {
    const { products, configs } = readLiveCatalog(seed(base));
    const added = products.find((p) => p.id === base.id);
    expect(added).toMatchObject({ name: "Custom Tee", priceCents: 1999, category: "Apparel" });
    expect(configs[base.id]?.slug).toBe(base.id);
    expect(configs[base.id]?.parts[0]?.label).toBe("Body");
  });

  it("hides archived and draft products, including archived seed rows", () => {
    const archived = readLiveCatalog(seed({ ...base, status: "archived" }));
    expect(archived.products.some((p) => p.id === base.id)).toBe(false);
    expect(archived.configs[base.id]).toBeUndefined();

    const seedArchived = readLiveCatalog(
      seed({ ...base, id: "heavyweight-boxy-tee", status: "archived" }),
    );
    expect(seedArchived.products.some((p) => p.id === "heavyweight-boxy-tee")).toBe(false);
  });

  it("uses the edited name and price of an overridden seed row", () => {
    const { products } = readLiveCatalog(
      seed({ ...base, id: "luna-glazed-mug", name: "Mug Mk II", priceCents: 3333 }),
    );
    expect(products.find((p) => p.id === "luna-glazed-mug")).toMatchObject({
      name: "Mug Mk II",
      priceCents: 3333,
    });
  });

  it("drops corrupt records rather than rendering them", () => {
    const storage = memoryStorage();
    storage.setItem(
      ADMIN_PRODUCTS_STORAGE_KEY,
      JSON.stringify({ state: { records: [{ id: "broken" }, base] } }),
    );
    const { products } = readLiveCatalog(storage);
    expect(products.some((p) => p.id === "broken")).toBe(false);
    expect(products.some((p) => p.id === base.id)).toBe(true);
  });
});

describe("catalog change notification (D-107)", () => {
  it("announces writes to same-tab subscribers", async () => {
    const seen = vi.fn();
    window.addEventListener(CATALOG_CHANGED_EVENT, seen);
    const service = createLocalCatalogAdminService({ storage: memoryStorage() });
    const result = await service.createProduct({
      slug: base.slug,
      name: base.name,
      description: base.description,
      category: base.category,
      priceCents: base.priceCents,
      status: base.status,
      parts: base.parts,
      decalZones: base.decalZones,
      engraveEnabled: base.engraveEnabled,
    });
    expect(result.ok).toBe(true);
    expect(seen).toHaveBeenCalledTimes(1);
    window.removeEventListener(CATALOG_CHANGED_EVENT, seen);
  });

  it("exposes the browser event for manual refreshes", () => {
    const seen = vi.fn();
    window.addEventListener(CATALOG_CHANGED_EVENT, seen);
    notifyCatalogChanged();
    expect(seen).toHaveBeenCalledTimes(1);
    window.removeEventListener(CATALOG_CHANGED_EVENT, seen);
  });
});

describe("server catalog merge (Phase 4)", () => {
  const row: ServerProduct = {
    id: "server-id",
    slug: "server-blank",
    name: "Server Blank",
    description: "From Postgres",
    category: "Apparel",
    priceCents: 7777,
    image: "/products/heavyweight-boxy-tee.png",
    modelUrl: "/models/shirt.glb",
    zones: { parts: ["body"], decalZones: ["chest"], engraveZones: [] },
    releasedAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-02-01T00:00:00.000Z",
  };

  it("maps a Postgres row into a storefront product and studio config", () => {
    const { products, configs } = readServerCatalog([row]);
    expect(products).toMatchObject([{ id: row.slug, name: row.name, priceCents: 7777 }]);
    expect(configs[row.slug]?.parts[0]?.label).toBe("body");
  });

  it("uses current prices and preserves studio presets without restoring archived seeds", () => {
    const slug = "heavyweight-boxy-tee";
    const merged = mergeCatalogs(readLiveCatalog(memoryStorage()), readServerCatalog([{ ...row, slug }]));
    expect(merged.products.map((product) => product.id)).toEqual([slug]);
    expect(merged.configs[slug]?.priceCents).toBe(row.priceCents);
    expect(merged.configs[slug]?.parts[0]?.swatches.length).toBeGreaterThan(1);
    expect(merged.configs["luna-glazed-mug"]).toBeUndefined();
  });

  it("uses the verified server row when a stale admin mirror exists", () => {
    const local = readLiveCatalog(seed(base));
    const server = readServerCatalog([{ ...row, slug: base.slug, name: "Old Name" }]);
    const merged = mergeCatalogs(local, server);
    expect(merged.products.find((p) => p.id === base.slug)?.name).toBe("Old Name");
    expect(merged.products.some((p) => p.id === row.slug)).toBe(false);
  });

  it("retains saved mesh names, finish ranges and zones for customized seeds", () => {
    const slug = "heavyweight-boxy-tee";
    const merged = mergeCatalogs(readLiveCatalog(memoryStorage()), readServerCatalog([{
      ...row, slug, zones: { customization: {
        parts: [{ id: "body", label: "Fabric", color: "#ab1234", meshNames: ["shirt"], finishable: true, gloss: [20, 60] }],
        decalZones: [{ id: "chest", label: "Chest", partId: "body" }], engraveEnabled: false,
      } },
    }]));
    expect(merged.configs[slug]?.parts[0]).toMatchObject({ label: "Fabric", meshNames: ["shirt"], glossRange: [20, 60], finishable: true });
    expect(merged.configs[slug]?.decal.zones[0]?.partId).toBe("body");
  });
});
