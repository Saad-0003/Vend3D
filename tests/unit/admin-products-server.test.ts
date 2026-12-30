import { expect, it, vi } from "vitest";

import { createAdminProductServer, updateAdminProductServer } from "@/server/actions/admin-products";

const db = vi.hoisted(() => ({
  findUnique: vi.fn(),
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
