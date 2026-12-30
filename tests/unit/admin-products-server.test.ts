import { expect, it, vi } from "vitest";

import { baseAdminProducts } from "@/lib/admin/catalog-ops";
import { pullAdminProducts, pushAdminProductCreate, pushAdminProductUpdate, pushAdminProductStatus } from "@/lib/backend-sync";
import { createAdminProductServer, updateAdminProductServer } from "@/server/actions/admin-products";

const db = vi.hoisted(() => ({
  findUnique: vi.fn(),
  findMany: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));
vi.mock("@/server/db", () => ({ prisma: { product: db } }));
vi.mock("@/server/auth", () => ({ requireAdmin: async () => ({ id: "admin" }) }));
vi.mock("@/server/rate-limit", () => ({
  allow: async () => true,
  LIMITS: { adminMutation: { max: 1, window: 1 } },
}));
vi.mock("@/server/supabase-admin", () => ({ uploadThumbnail: async () => null }));

const draft = {
  slug: "studio-tee", name: "Studio Tee", description: "Demo", price: "12.99",
  category: "Apparel", status: "draft", fallbackImage: "/original.png",
  parts: [{ id: "body", label: "Fabric", color: "#c6f135", meshNames: ["body"], finishable: true, gloss: [0, 60] }],
  decalZones: [], engraveEnabled: false,
};

it("preserves a draft and its controls after reopening", async () => {
  db.findUnique.mockResolvedValueOnce(null);
  db.create.mockImplementationOnce(({ data }) => ({ ...data, updatedAt: new Date() }));
  const result = await createAdminProductServer(draft);
  expect(result).toMatchObject({ ok: true, product: { status: "draft", parts: draft.parts } });
});

it("does not mask failed uploads with a previous thumbnail", async () => {
  db.findUnique.mockResolvedValueOnce({ category: "SHIRT" });
  const result = await updateAdminProductServer(draft.slug, { ...draft, cardImage: { dataUrl: "invalid" } });
  expect(result).toEqual({ ok: false, error: expect.stringContaining("Upload failed") });
  expect(db.update).not.toHaveBeenCalled();
});

it("keeps an existing model when editing metadata", async () => {
  db.findUnique.mockResolvedValueOnce({ category: "SHIRT" });
  db.update.mockImplementationOnce(({ data }) => ({ ...data, slug: draft.slug, modelUrl: "/old.glb", updatedAt: new Date() }));
  expect((await updateAdminProductServer(draft.slug, draft)).ok).toBe(true);
  expect(db.update.mock.calls[0]?.[0].data.modelUrl).toBeUndefined();
});

it("restores legacy zone IDs and keeps the draft marker out of archived products", async () => {
  const zones = { parts: ["body"], decalZones: ["front"], draft: true };
  const record = {
    ...draft, updatedAt: new Date(), active: false, basePriceCents: 1299, category: "SHIRT",
    previewImageUrl: "/preview.png", modelUrl: "/tee.glb", customizableZones: zones,
  };
  db.findMany.mockResolvedValueOnce([record]);
  expect(await pullAdminProducts()).toMatchObject([{
    parts: [{ id: "body" }], decalZones: [{ id: "front", partId: "body" }], status: "draft",
  }]);
  db.findUnique.mockResolvedValueOnce(record);
  db.update.mockImplementationOnce(({ data }) => ({ ...record, ...data }));
  expect(await pushAdminProductStatus(record.slug, "archived")).toMatchObject({
    ok: true, product: { status: "archived" },
  });
  expect(db.update).toHaveBeenLastCalledWith({
    where: { slug: record.slug },
    data: { active: false, customizableZones: { ...zones, draft: false } },
  });
});

it("separates a slug conflict from an unconfirmed network write", async () => {
  const product = { ...baseAdminProducts()[0]!, slug: draft.slug, name: draft.name, description: draft.description };
  db.findUnique.mockResolvedValueOnce({ id: "existing" });
  expect(await pushAdminProductCreate(product)).toEqual({ ok: false, error: "That slug is already in use." });
  db.findUnique.mockRejectedValue(new Error("offline"));
  db.findMany.mockRejectedValueOnce(new Error("offline"));
  expect(await pullAdminProducts()).toBeNull();
  for (const result of [
    await pushAdminProductCreate(product),
    await pushAdminProductUpdate(product.slug, product),
    await pushAdminProductStatus(product.slug, "active"),
  ]) {
    expect(result).toMatchObject({ ok: false, error: expect.stringContaining("Could not confirm") });
  }
});
