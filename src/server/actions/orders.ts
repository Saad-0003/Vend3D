"use server";

import { z } from "zod";
import { Prisma, type Order } from "@prisma/client";

import { placeOrderServerSchema } from "@/lib/checkout/schemas";
import { shippingPriceCents } from "@/lib/checkout/shipping";
import { buildOrderRecord, priceOrderLines, type OrderRecord } from "@/lib/checkout/order";
import { configurationSchema } from "@/lib/products/configuration";
import { requireUser } from "@/server/auth";
import { prisma } from "@/server/db";
import { allow, LIMITS } from "@/server/rate-limit";

export type OrderResult = { ok: true; order: OrderRecord } | { ok: false; error: string };

async function toRecord(order: Order): Promise<OrderRecord | null> {
  const items = await prisma.orderItem.findMany({ where: { orderId: order.id } });
  const lines = [];
  for (const item of items) {
    const config = configurationSchema.safeParse(item.designConfigSnapshot);
    if (!config.success) continue;
    // OrderItem keeps a plain product id so history survives deletion. Resolve
    // the current slug for the thumbnail; fall back to the id if it is gone.
    const product = z.string().uuid().safeParse(item.productId).success
      ? await prisma.product.findUnique({ where: { id: item.productId }, select: { slug: true } })
      : null;
    lines.push({
      id: item.id,
      slug: product?.slug ?? item.productId,
      name: item.productName,
      configuration: config.data,
      thumbnail: "",
      qty: item.quantity,
      unitCents: item.unitPriceCents,
    });
  }
  return buildOrderRecord({
    id: order.id,
    checkoutKey: order.checkoutKey,
    createdAt: order.createdAt.toISOString(),
    lines,
    address: {
      fullName: order.shippingFullName ?? "",
      email: order.shippingEmail ?? "",
      phone: order.shippingPhone ?? "",
      address: order.shippingAddress ?? "",
      city: order.shippingCity ?? "",
      province: order.shippingProvince ?? "",
      postalCode: order.shippingPostalCode ?? "",
    },
    shippingMethodId: (order.shippingMethodId ?? "standard") as OrderRecord["shippingMethodId"],
    cardBrand: order.cardBrand === "MASTERCARD" ? "MASTERCARD" : "VISA",
    cardLast4: order.cardLast4,
  });
}

export async function listOrdersServer(): Promise<OrderRecord[]> {
  let userId: string;
  try {
    userId = (await requireUser()).id;
  } catch {
    return [];
  }
  const rows = await prisma.order.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
  const records = await Promise.all(rows.map(toRecord));
  return records.filter((record): record is OrderRecord => record !== null);
}

export async function getOrderServer(id: string): Promise<OrderRecord | null> {
  if (!z.string().uuid().safeParse(id).success) return null;
  let userId: string;
  try {
    userId = (await requireUser()).id;
  } catch {
    return null;
  }
  const row = await prisma.order.findFirst({ where: { id, userId } });
  return row ? toRecord(row) : null;
}

export async function placeOrderServer(input: unknown): Promise<OrderResult> {
  const parsed = placeOrderServerSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Check the checkout details and try again." };
  }
  let userId: string;
  try {
    userId = (await requireUser()).id;
  } catch {
    return { ok: false, error: "Your session expired. Sign in again to place the order." };
  }
  if (!(await allow(`checkout:${userId}`, LIMITS.checkout.max, LIMITS.checkout.window))) {
    return { ok: false, error: "Too many checkout attempts. Try again in a minute." };
  }

  const existing = await prisma.order.findUnique({ where: { checkoutKey: parsed.data.checkoutKey } });
  if (existing) {
    if (existing.userId !== userId) return { ok: false, error: "That checkout key is already used." };
    const record = await toRecord(existing);
    return record ? { ok: true, order: record } : { ok: false, error: "That order could not be read." };
  }

  // The pooled Supabase connection adds latency to every statement; Prisma's
  // 5s interactive-transaction default aborts a valid order mid-transaction.
  const outcome = await prisma.$transaction(async (tx) => {
    const cart = await tx.cartItem.findMany({
      where: { userId },
      include: { product: true, design: true },
    });
    const priced = priceOrderLines(
      cart.map((line) => ({
        productId: line.productId,
        productName: line.product?.name ?? "Product",
        quantity: line.quantity,
        config: line.design?.config,
        basePriceCents: line.product?.basePriceCents ?? 0,
        active: line.product?.active ?? false,
      })),
    );
    if (priced.items.length === 0) return { created: null, excludedCount: priced.excludedCount };

    const subtotalCents = priced.items.reduce((sum, line) => sum + line.unitCents * line.quantity, 0);
    const shippingCents = shippingPriceCents(parsed.data.shippingMethodId);
    const created = await tx.order.create({
      data: {
        userId,
        status: "PAID",
        totalCents: subtotalCents + shippingCents,
        checkoutKey: parsed.data.checkoutKey,
        paymentMethod: "DEMO_CARD",
        cardBrand: parsed.data.cardBrand,
        cardLast4: parsed.data.cardLast4,
        subtotalCents,
        shippingCents,
        shippingMethodId: parsed.data.shippingMethodId,
        shippingFullName: parsed.data.address.fullName,
        shippingEmail: parsed.data.address.email,
        shippingPhone: parsed.data.address.phone,
        shippingAddress: parsed.data.address.address,
        shippingCity: parsed.data.address.city,
        shippingProvince: parsed.data.address.province,
        shippingPostalCode: parsed.data.address.postalCode,
        statusHistory: [{ status: "Placed", at: new Date().toISOString() }] as unknown as Prisma.InputJsonValue,
        notes: [] as unknown as Prisma.InputJsonValue,
        items: {
          create: priced.items.map((line) => ({
            productId: line.productId,
            productName: line.productName,
            quantity: line.quantity,
            unitPriceCents: line.unitCents,
            designConfigSnapshot: line.configuration as unknown as Prisma.InputJsonValue,
          })),
        },
      },
    });
    await tx.cartItem.deleteMany({ where: { userId } });
    return { created, excludedCount: priced.excludedCount };
  }, { maxWait: 10_000, timeout: 30_000 });

  if (!outcome.created) {
    return outcome.excludedCount > 0
      ? { ok: false, error: "Some items are no longer available. Update your cart and try again." }
      : { ok: false, error: "Your cart is empty — add a design before checking out." };
  }
  const record = await toRecord(outcome.created);
  return record
    ? { ok: true, order: { ...record, excludedItemCount: outcome.excludedCount } }
    : { ok: false, error: "The order was placed but could not be displayed." };
}
