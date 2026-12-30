"use server";

import { z } from "zod";
import { Prisma } from "@prisma/client";

import { placeOrderServerSchema } from "@/lib/checkout/schemas";
import { shippingPriceCents } from "@/lib/checkout/shipping";
import { priceOrderLines, type OrderRecord } from "@/lib/checkout/order";
import { requireUser } from "@/server/auth";
import { prisma } from "@/server/db";
import { toOrderRecord } from "@/server/order-records";
import { allow, LIMITS } from "@/server/rate-limit";

export type OrderResult = { ok: true; order: OrderRecord } | { ok: false; error: string };

/** `null` means "no session" so the client keeps its local mirror instead of
 * treating an anonymous visitor as someone with zero orders. */
export async function listOrdersServer(): Promise<OrderRecord[] | null> {
  let userId: string;
  try {
    userId = (await requireUser()).id;
  } catch {
    return null;
  }
  const rows = await prisma.order.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return Promise.all(rows.map(toOrderRecord));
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
  return row ? toOrderRecord(row) : null;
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
    return { ok: true, order: await toOrderRecord(existing) };
  }

  // The pooled Supabase connection adds latency to every statement; Prisma's
  // 5s interactive-transaction default aborts a valid order mid-transaction.
  const outcome = await prisma.$transaction(async (tx) => {
    const cart = await tx.cartItem.findMany({
      where: { userId },
      take: 51,
      include: { product: true, design: true },
    });
    if (cart.length > 50) return { created: null, excludedCount: 0, changed: true };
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

    const reviewed = new Map(parsed.data.reviewed.map((item) => [item.id, item]));
    if (priced.excludedCount || reviewed.size !== cart.length || parsed.data.reviewed.length !== cart.length ||
      cart.some((line) => {
        const item = reviewed.get(line.id);
        return !item || item.qty !== line.quantity || item.unitCents !== line.product.basePriceCents;
      })) {
      return { created: null, excludedCount: priced.excludedCount, changed: true };
    }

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
    await tx.cartItem.deleteMany({ where: { userId, id: { in: [...reviewed.keys()] } } });
    return { created, excludedCount: priced.excludedCount };
  }, { maxWait: 10_000, timeout: 30_000 });

  if (!outcome.created) {
    if (outcome.changed && !outcome.excludedCount) return { ok: false, error: "Your cart or prices changed. Review the updated cart and try again." };
    return outcome.excludedCount > 0
      ? { ok: false, error: "Some items are no longer available. Update your cart and try again." }
      : { ok: false, error: "Your cart is empty — add a design before checking out." };
  }
  const record = await toOrderRecord(outcome.created);
  return { ok: true, order: { ...record, excludedItemCount: outcome.excludedCount } };
}
