import { beforeEach, expect, it, vi } from "vitest";

import {
  pullCart, pullDesigns, pullOrders, pushProfileUpdate, pushCart, pushDeleteDesign, pushDuplicateDesign,
  pushRenameDesign, pushSaveDesign,
} from "@/lib/backend-sync";
import { getProductConfig } from "@/lib/products/config";
import { defaultConfiguration } from "@/lib/products/configuration";
import { clearCartServer } from "@/server/actions/cart";

const mocks = vi.hoisted(() => {
  const tx = {
    design: {
      create: vi.fn(), update: vi.fn(), deleteMany: vi.fn(), findFirst: vi.fn(),
      findUnique: vi.fn(), findMany: vi.fn(), updateMany: vi.fn(),
    },
    cartItem: { findMany: vi.fn(), deleteMany: vi.fn(), create: vi.fn() },
    product: { findUnique: vi.fn(), findMany: vi.fn() },
  };
  return {
    prisma: { ...tx, $transaction: vi.fn(async (run: (client: typeof tx) => Promise<void>) => run(tx)) },
    requireUser: vi.fn(), allow: vi.fn(), uploadThumbnail: vi.fn(), removeThumbnail: vi.fn(),
  };
});

vi.mock("@/server/actions/orders", () => ({ listOrdersServer: async () => { throw new Error("offline"); } }));
vi.mock("@/server/actions/profile", () => ({ updateProfile: async () => { throw new Error("offline"); } }));
vi.mock("@/server/db", () => ({ prisma: mocks.prisma }));
vi.mock("@/server/auth", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/server/rate-limit", () => ({
  allow: mocks.allow, LIMITS: { designSave: { max: 2, window: 10 } },
}));
vi.mock("@/server/supabase-admin", () => ({
  uploadThumbnail: mocks.uploadThumbnail, removeThumbnail: mocks.removeThumbnail,
}));

const { product, design, cartItem } = mocks.prisma;
const id = crypto.randomUUID();
const userId = "owner";
const item = { id: "p", slug: "heavyweight-boxy-tee", name: "Tee", basePriceCents: 2499 };
const configuration = defaultConfiguration(getProductConfig(item.slug)!);
const input = { slug: item.slug, productName: item.name, name: "Blue", configuration, thumbnail: "sample" };
const line = { id: "local", slug: item.slug, name: item.name, qty: 2, unitCents: 1, thumbnail: "sample", configuration };
const row = {
  id, userId, productId: item.id, product: item, name: input.name, config: configuration,
  thumbnailUrl: "/preview", createdAt: new Date(), updatedAt: new Date(),
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.requireUser.mockResolvedValue({ id: userId });
  mocks.allow.mockResolvedValue(true);
  mocks.uploadThumbnail.mockResolvedValue("/preview");
  product.findUnique.mockResolvedValue(item);
  product.findMany.mockResolvedValue([item]);
  design.findMany.mockResolvedValue([]);
  design.create.mockImplementation(({ data }) => ({ ...row, ...data }));
  cartItem.create.mockImplementation(({ data }) => ({ ...data, id: "server" }));
});

it("keeps cart support rows and invalid versions out of the design library", async () => {
  design.findMany.mockResolvedValue([row, { ...row, name: "Cart · Tee" }, { ...row, config: {} }]);
  expect(await pullDesigns()).toMatchObject([{ id, configuration, productName: "Tee" }]);
  expect(design.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId } }));
});

it("returns the confirmed design and coordinates its owner-scoped thumbnail", async () => {
  expect(await pushSaveDesign(input)).toMatchObject({ id, thumbnail: "/preview" });
  expect(mocks.uploadThumbnail).toHaveBeenCalledWith(userId, id, input.thumbnail);
  expect(design.update).toHaveBeenCalledWith({ where: { id, userId }, data: { thumbnailUrl: "/preview" } });
  design.deleteMany.mockResolvedValue({ count: 1 });
  await pushDeleteDesign(id);
  expect(design.deleteMany).toHaveBeenCalledWith({ where: { id, userId } });
  expect(mocks.removeThumbnail).not.toHaveBeenCalled();
});

it("renames and duplicates an owned, supported version", async () => {
  design.updateMany.mockResolvedValue({ count: 1 });
  design.findUnique.mockResolvedValue({ ...row, name: "New" });
  design.findFirst.mockResolvedValue(row);
  expect(await pushRenameDesign(id, " New ")).toMatchObject({ name: "New" });
  expect(design.updateMany).toHaveBeenCalledWith({ where: { id, userId }, data: { name: "New" } });
  expect(await pushDuplicateDesign(id)).toMatchObject({ name: "Blue copy", configuration });
  expect(design.findFirst).toHaveBeenCalledWith({ where: { id, userId } });
});

it("rejects missing designs without creating copies or deleting their files", async () => {
  design.updateMany.mockResolvedValue({ count: 0 });
  design.deleteMany.mockResolvedValue({ count: 0 });
  design.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ ...row, config: {} });
  expect(await pushRenameDesign(id, "Other")).toBeNull();
  expect(await pushDuplicateDesign(id)).toBeNull();
  expect(await pushDuplicateDesign(id)).toBeNull();
  await pushDeleteDesign(id);
  expect(mocks.removeThumbnail).not.toHaveBeenCalled();
  expect(design.create).not.toHaveBeenCalled();
});

it("stops invalid, throttled and missing-product saves", async () => {
  expect(await pushSaveDesign({ ...input, name: " " })).toBeNull();
  mocks.allow.mockResolvedValueOnce(false);
  expect(await pushSaveDesign(input)).toBeNull();
  product.findUnique.mockResolvedValue(null);
  expect(await pushSaveDesign(input)).toBeNull();
  expect(design.create).not.toHaveBeenCalled();
});

it("returns a confirmed save after an interrupted response without re-uploading the image", async () => {
  const retry = { ...input, requestId: id };
  design.findFirst.mockResolvedValueOnce(row).mockResolvedValueOnce({ ...row, config: {} });
  expect(await pushSaveDesign(retry)).toMatchObject({ id, thumbnail: "/preview" });
  expect(design.findFirst).toHaveBeenCalledWith({ where: { id, userId, productId: item.id } });
  expect(await pushSaveDesign(retry)).toBeNull();
  expect(mocks.uploadThumbnail).not.toHaveBeenCalled();
  expect(design.create).not.toHaveBeenCalled();
});

it("saves a design without a preview and uses the request ID for future retries", async () => {
  expect(await pushSaveDesign({ ...input, requestId: id, thumbnail: "" })).toMatchObject({ id, thumbnail: "" });
  expect(design.create).toHaveBeenCalledWith({ data: expect.objectContaining({ id, userId }) });
  expect(mocks.uploadThumbnail).not.toHaveBeenCalled();
});

it("does not confirm renames when the saved row disappears or becomes unreadable", async () => {
  expect(await pushRenameDesign("invalid", "Test")).toBeNull();
  expect(design.updateMany).not.toHaveBeenCalled();
  design.updateMany.mockResolvedValue({ count: 1 });
  design.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ ...row, config: {} });
  expect(await pushRenameDesign(id, "Test")).toBeNull();
  expect(await pushRenameDesign(id, "Test")).toBeNull();
});

it("leaves the previous cart intact when IDs repeat or a product is unavailable", async () => {
  expect(await pushCart([line, line])).toBeNull();
  expect(product.findMany).not.toHaveBeenCalled();
  product.findMany.mockResolvedValueOnce([]);
  expect(await pushCart([line])).toBeNull();
  expect(cartItem.deleteMany).not.toHaveBeenCalled();
  expect(mocks.uploadThumbnail).not.toHaveBeenCalled();
});

it("uses a blank preview when the image is missing or the upload fails", async () => {
  expect(await pushCart([{ ...line, thumbnail: "" }])).toMatchObject([{ thumbnail: "" }]);
  expect(mocks.uploadThumbnail).not.toHaveBeenCalled();
  mocks.uploadThumbnail.mockResolvedValueOnce(null);
  expect(await pushCart([line])).toMatchObject([{ thumbnail: "" }]);
  expect(mocks.uploadThumbnail).toHaveBeenCalledTimes(1);
  mocks.uploadThumbnail.mockRejectedValueOnce(new Error("Storage unavailable"));
  expect(await pushCart([line])).toMatchObject([{ thumbnail: "", qty: line.qty }]);
});

it("syncs old carts with oversized stage PNGs without dropping any design data", async () => {
  const legacy = { ...line, thumbnail: "data:image/png;base64," + "A".repeat(1_100_000) };
  expect(await pushCart([legacy])).toMatchObject([{ thumbnail: "", configuration, qty: line.qty }]);
  expect(mocks.uploadThumbnail).not.toHaveBeenCalled();
  expect(legacy.thumbnail.length).toBeGreaterThan(1_000_000);
});

it("uses server prices and IDs on cart push, then reads only supported versions", async () => {
  const saved = await pushCart([line]);
  expect(saved).toEqual([{ ...line, id: "server", thumbnail: "/preview", unitCents: item.basePriceCents }]);
  expect(cartItem.deleteMany).toHaveBeenCalledWith({ where: { userId } });
  expect(cartItem.create).toHaveBeenCalledWith({ data: {
    userId, productId: item.id, designId: id, quantity: 2, unitPriceCents: item.basePriceCents,
  } });
  cartItem.findMany.mockResolvedValue([
    { id: "server", product: item, design: row, quantity: 2 },
    { product: item, design: { config: {} } },
  ]);
  expect(await pullCart()).toEqual(saved);
  expect(cartItem.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId } }));
});

it("reuses a previous design and removes only obsolete cart designs", async () => {
  design.findMany.mockResolvedValue([row, { ...row, id: "old", productId: "other" }]);
  expect(await pushCart([line])).toHaveLength(1);
  expect(design.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id, userId } }));
  expect(design.create).not.toHaveBeenCalled();
  expect(mocks.uploadThumbnail).not.toHaveBeenCalled();
  expect(design.deleteMany).toHaveBeenCalledWith({ where: { userId, id: { in: ["old"] } } });
});

it("retains the client mirror on malformed requests or unavailable persistence", async () => {
  expect(await pushCart([{ ...line, qty: 0 }])).toBeNull();
  expect(cartItem.deleteMany).not.toHaveBeenCalled();
  product.findMany.mockRejectedValueOnce(new Error("offline"));
  expect(await pushCart([line])).toBeNull();
  cartItem.findMany.mockRejectedValueOnce(new Error("offline"));
  expect(await pullCart()).toBeNull();
});

it("never accesses shopping rows after sign-out", async () => {
  mocks.requireUser.mockRejectedValue(new Error("Sign in"));
  expect(await pullCart()).toBeNull();
  expect(await pushCart([line])).toBeNull();
  await clearCartServer();
  expect(await pullDesigns()).toEqual([]);
  expect(await pushSaveDesign(input)).toBeNull();
  expect(await pushRenameDesign(id, "Other")).toBeNull();
  expect(await pushDuplicateDesign(id)).toBeNull();
  await pushDeleteDesign(id);
  expect(cartItem.deleteMany).not.toHaveBeenCalled();
  expect(design.findMany).not.toHaveBeenCalled();
  expect(design.deleteMany).not.toHaveBeenCalled();
});

it("distinguishes an unreachable order history from an empty history", async () => {
  expect(await pullOrders()).toBeNull();
  expect(await pushProfileUpdate({ displayName: "Sample" })).toBeNull();
});

it("retains a valid cart UUID and rejects mixed product configurations before replacing rows", async () => {
  await pushCart([{ ...line, id }]);
  expect(cartItem.create).toHaveBeenCalledWith({ data: expect.objectContaining({ userId, id }) });
  cartItem.deleteMany.mockClear();
  expect(await pushCart([{ ...line, slug: "wrong" }])).toBeNull();
  expect(cartItem.deleteMany).not.toHaveBeenCalled();
});
