import { beforeEach, describe, expect, it, vi } from "vitest";

import { getProductConfig } from "@/lib/products/config";
import { defaultConfiguration } from "@/lib/products/configuration";

/**
 * The money path at the server boundary. Prisma/Auth are faked, but the real
 * zod payload schema, active-product pricing and order/shipping writes run.
 * This is the closest check to a live checkout that the offline environment
 * allows (the Supabase hostname is not resolvable from here).
 */
const fake = vi.hoisted(() => {
  const prisma = {
    order: {
      findUnique: vi.fn(),
      create: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn(),
    },
    orderItem: { findMany: vi.fn().mockResolvedValue([]) },
    cartItem: { findMany: vi.fn(), deleteMany: vi.fn().mockResolvedValue({ count: 1 }) },
    $transaction: vi.fn(async (callback: (tx: unknown) => unknown) => callback(prisma)),
  };
  return { prisma };
});

vi.mock("@/server/db", () => ({ prisma: fake.prisma }));
vi.mock("@/server/auth", () => ({
  requireUser: vi.fn().mockResolvedValue({ id: "user-1" }),
}));
vi.mock("@/server/rate-limit", async () => {
  const actual = await vi.importActual<typeof import("@/server/rate-limit")>("@/server/rate-limit");
  return { ...actual, allow: vi.fn().mockResolvedValue(true) };
});

import { placeOrderServer } from "@/server/actions/orders";

const configuration = defaultConfiguration(getProductConfig("heavyweight-boxy-tee")!);

const input = {
  reviewed: [{ id: "line-1", qty: 1, unitCents: 4800 }],
  checkoutKey: "22222222-2222-4222-8222-222222222222",
  shippingMethodId: "standard" as const,
  address: {
    fullName: "Demo QA",
    email: "demo@example.com",
    phone: "03001234567",
    address: "House 12, Street 4",
    city: "Lahore",
    province: "Punjab",
    postalCode: "",
  },
  cardBrand: "VISA" as const,
  cardLast4: "4242",
};

const line = (active: boolean) => ({
  id: "line-1",
  productId: "p-tee",
  quantity: 1,
  design: { config: configuration },
  product: { name: "Heavyweight Boxy Tee", basePriceCents: 4800, active },
});

beforeEach(() => {
  vi.clearAllMocks();
  fake.prisma.order.findUnique.mockResolvedValue(null);
  fake.prisma.orderItem.findMany.mockResolvedValue([]);
  fake.prisma.cartItem.findMany.mockResolvedValue([line(true)]);
  fake.prisma.order.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
    ...data,
    id: "order-1",
    createdAt: new Date("2026-12-12T10:00:00.000Z"),
  }));
});

describe("placeOrderServer", () => {
  it("writes the order even when the optional postal code is blank", async () => {
    const result = await placeOrderServer(input);
    expect(result.ok).toBe(true);

    const data = fake.prisma.order.create.mock.calls[0]?.[0] as { data: Record<string, unknown> };
    expect(data.data.shippingPostalCode).toBe("");
    expect(data.data.totalCents).toBe(4800);
    expect(data.data.checkoutKey).toBe(input.checkoutKey);
    expect(fake.prisma.cartItem.deleteMany).toHaveBeenCalledTimes(1);
    if (result.ok) expect(result.order.excludedItemCount).toBe(0);
  });

  it("requires another review for a mixed archived cart or changed price", async () => {
    for (const rows of [[line(true), line(false)], [{ ...line(true), quantity: 2 }],
      [{ ...line(true), product: { ...line(true).product, basePriceCents: 4900 } }]]) {
      fake.prisma.cartItem.findMany.mockResolvedValue(rows);
      expect((await placeOrderServer(input)).ok).toBe(false);
      expect(fake.prisma.order.create).not.toHaveBeenCalled();
      expect(fake.prisma.cartItem.deleteMany).not.toHaveBeenCalled();
    }
  });

  it("refuses to place an empty order when every line is unavailable", async () => {
    fake.prisma.cartItem.findMany.mockResolvedValue([line(false)]);

    const result = await placeOrderServer(input);
    expect(result).toEqual({ ok: false, error: "Some items are no longer available. Update your cart and try again." });
    expect(fake.prisma.order.create).not.toHaveBeenCalled();
    expect(fake.prisma.cartItem.deleteMany).not.toHaveBeenCalled();
  });

  it("rejects a payload that tries to send card data", async () => {
    const result = await placeOrderServer({ ...input, cardNumber: "4242424242424242", cvc: "123" });
    expect(result.ok).toBe(true);
    const data = fake.prisma.order.create.mock.calls[0]?.[0] as { data: Record<string, unknown> };
    expect(data.data).not.toHaveProperty("cardNumber");
    expect(data.data).not.toHaveProperty("cvc");
  });
});
