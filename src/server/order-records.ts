import type { Order } from "@prisma/client";

import { configurationSchema } from "@/lib/products/configuration";
import {
  buildOrderRecord,
  normalizeNotes,
  normalizeStatusHistory,
  orderStatusFromDb,
  type OrderRecord,
} from "@/lib/checkout/order";
import { prisma } from "@/server/db";

/**
 * One DB `Order` (plus its items) as the UI's `OrderRecord`. Shared by the
 * customer reads and the admin actions so both render the same record. The
 * fulfilment state and notes live in the JSON columns the checkout writes;
 * `Order.status` is the payment state and only seeds the fallback.
 */
export async function toOrderRecord(order: Order): Promise<OrderRecord> {
  const items = await prisma.orderItem.findMany({ where: { orderId: order.id } });
  const lines = [];
  for (const item of items) {
    const config = configurationSchema.safeParse(item.designConfigSnapshot);
    if (!config.success) continue;
    // The snapshot carries the product slug, so the thumbnail survives even
    // after the product row is gone (OrderItem has no product FK by design).
    lines.push({
      id: item.id,
      slug: config.data.slug,
      name: item.productName,
      configuration: config.data,
      thumbnail: "",
      qty: item.quantity,
      unitCents: item.unitPriceCents,
    });
  }

  const createdAt = order.createdAt.toISOString();
  const fallbackStatus = orderStatusFromDb(order.status);
  const statusHistory = normalizeStatusHistory(order.statusHistory, fallbackStatus, createdAt);
  const status = statusHistory[statusHistory.length - 1]?.status ?? fallbackStatus;

  const record = buildOrderRecord({
    id: order.id,
    checkoutKey: order.checkoutKey,
    createdAt,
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

  return {
    ...record,
    status,
    statusHistory,
    notes: normalizeNotes(order.notes),
  };
}
