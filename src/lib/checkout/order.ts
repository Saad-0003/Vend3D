import type { CardBrand } from "@/lib/payment/card";
import { shippingPriceCents, type ShippingMethodId } from "@/lib/checkout/shipping";
import { configurationSchema, type Configuration } from "@/lib/products/configuration";
import { configurationKey } from "@/lib/products/customization";
import type { CartLine } from "@/stores/cart-store";

/** A server acknowledgement may replace preview data without changing the purchase. */
export function matchesReview(reviewed: CartLine[] | null, current: CartLine[]) {
  if (reviewed === current) return true;
  if (!reviewed || reviewed.length !== current.length) return false;
  return reviewed.every((line, index) => {
    const next = current[index];
    return next && line.id === next.id && line.slug === next.slug && line.name === next.name &&
      line.qty === next.qty && line.unitCents === next.unitCents &&
      configurationKey(line.configuration) === configurationKey(next.configuration);
  });
}

/**
 * Order records (plan.md Phase 9 / ARCHITECTURE.md §5). Everything an order
 * needs is snapshotted at checkout — unit price, design config, address — so
 * history survives product edits and cart changes. Money is integer cents.
 *
 * `status` starts as "Placed" (Phase 9's demo word for PAID; D-048) and can
 * then be advanced from the admin screens (U6). `DEMO_ORDER_STATUSES` is the
 * one vocabulary list; its mapping to the planned database enum is in
 * DECISIONS.md D-096. Status history and internal notes ship on the record
 * itself so the admin service and the customer-facing timeline read the same
 * seam (`vend3d-orders`).
 */

export const ORDER_STATUS = "Placed" as const;

export const DEMO_ORDER_STATUSES = ["Placed", "Processing", "Shipped", "Delivered", "Cancelled"] as const;
export type OrderStatus = (typeof DEMO_ORDER_STATUSES)[number];

/** Forward-only demo transitions; a cancel is allowed until the order ships. */
export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  Placed: ["Processing", "Cancelled"],
  Processing: ["Shipped", "Cancelled"],
  Shipped: ["Delivered"],
  Delivered: [],
  Cancelled: [],
};

/** The statuses an admin may offer for `status`. Terminal states stay final. */
export function nextOrderStatuses(status: string): OrderStatus[] {
  return ORDER_TRANSITIONS[status as OrderStatus] ?? [];
}

export function isOrderStatus(value: string): value is OrderStatus {
  return (DEMO_ORDER_STATUSES as readonly string[]).includes(value);
}

/** One timestamped status change, seeded at placement. */
export type OrderStatusEvent = { status: OrderStatus; at: string };

/** Back-office-only annotation; never surfaces on the customer screen. */
export type OrderNote = { id: string; body: string; at: string };

export type OrderItem = {
  id: string;
  slug: string;
  name: string;
  configuration: Configuration;
  /**
   * `data:` URL snapshot, or empty when capture was unavailable. Optional
   * because a rehydrated order drops it: a full-canvas PNG is megabytes and
   * persisting it exhausts the localStorage quota.
   */
  thumbnail?: string;
  qty: number;
  unitCents: number;
};

export type OrderAddress = {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  province: string;
  postalCode: string;
};

export type OrderRecord = {
  id: string;
  /**
   * Browser-generated id from checkout. Kept as a lookup alias when the server
   * assigns a different DB id, so `/order/[id]` stays valid after the reply.
   */
  localId?: string;
  checkoutKey: string;
  status: OrderStatus;
  createdAt: string;
  items: OrderItem[];
  /** Total units, for the badge on `/order/[id]`. */
  itemCount: number;
  /** Cart lines skipped at checkout (archived product or unusable config). */
  excludedItemCount?: number;
  subtotalCents: number;
  shippingCents: number;
  shippingMethodId: ShippingMethodId;
  totalCents: number;
  address: OrderAddress;
  /** Display only — no card data is ever stored (ARCHITECTURE.md §3.3). */
  cardBrand: CardBrand;
  cardLast4: string;
  /** Placement plus every admin advance, oldest first (U6). */
  statusHistory: OrderStatusEvent[];
  /** Admin-only free-form notes (U6); optional for pre-U6 records. */
  notes?: OrderNote[];
};

/** Line items are copied as-is; the cart's snapshot is already the order's snapshot. */
export function toOrderItems(lines: CartLine[]): OrderItem[] {
  return lines.map((line) => ({
    id: line.id,
    slug: line.slug,
    name: line.name,
    configuration: line.configuration,
    thumbnail: line.thumbnail,
    qty: line.qty,
    unitCents: line.unitCents,
  }));
}

/** Totals recomputed from the lines, never from anything the client sent for display. */
export function orderTotals(lines: CartLine[], shippingMethodId: string | undefined) {
  // Inline, not `selectSubtotalCents`: that helper lives in a "use client"
  // store and cannot be called by the server actions that rebuild orders.
  const subtotalCents = lines.reduce((sum, line) => sum + line.unitCents * line.qty, 0);
  const shippingCents = shippingPriceCents(shippingMethodId);
  return {
    subtotalCents,
    shippingCents,
    totalCents: subtotalCents + shippingCents,
    itemCount: lines.reduce((sum, l) => sum + l.qty, 0),
  };
}

export type OrderPriceLine = {
  productId: string;
  productName: string;
  quantity: number;
  config: unknown;
  /** The DB product's current price — the client's display total is never used. */
  basePriceCents: number;
  /** Soft-deleted products are no longer orderable (plan.md Phase 9 edge case). */
  active: boolean;
};

export type PricedOrderLine = {
  productId: string;
  productName: string;
  quantity: number;
  configuration: Configuration;
  unitCents: number;
};

/**
 * Server-side pricing: skip archived products and unusable configs, and count
 * what was left out so the confirmation can say so. Money stays integer cents.
 */
export function priceOrderLines(lines: OrderPriceLine[]): {
  items: PricedOrderLine[];
  excludedCount: number;
} {
  const items: PricedOrderLine[] = [];
  let excludedCount = 0;
  for (const line of lines) {
    const config = configurationSchema.safeParse(line.config);
    if (!line.active || !config.success) {
      excludedCount += 1;
      continue;
    }
    items.push({
      productId: line.productId,
      productName: line.productName,
      quantity: line.quantity,
      configuration: config.data,
      unitCents: line.basePriceCents,
    });
  }
  return { items, excludedCount };
}

/**
 * Pure order construction. `id` and `now` are injectable so the tests are
 * deterministic and the store is the only place that generates them.
 */
export function buildOrderRecord(input: {
  id: string;
  checkoutKey: string;
  createdAt?: string;
  lines: CartLine[];
  address: OrderAddress;
  shippingMethodId: ShippingMethodId;
  cardBrand: CardBrand;
  cardLast4: string;
}): OrderRecord {
  const totals = orderTotals(input.lines, input.shippingMethodId);
  const createdAt = input.createdAt ?? new Date().toISOString();
  return {
    id: input.id,
    checkoutKey: input.checkoutKey,
    status: ORDER_STATUS,
    createdAt,
    items: toOrderItems(input.lines),
    itemCount: totals.itemCount,
    subtotalCents: totals.subtotalCents,
    shippingCents: totals.shippingCents,
    shippingMethodId: input.shippingMethodId,
    totalCents: totals.totalCents,
    address: input.address,
    cardBrand: input.cardBrand,
    cardLast4: input.cardLast4,
    // Placement is an event too, so the timeline always has at least one step.
    statusHistory: [{ status: ORDER_STATUS, at: createdAt }],
  };
}

/** Newest first, for `/order/[id]` neighbours and any future history list. */
export function sortOrdersNewest(orders: OrderRecord[]): OrderRecord[] {
  return [...orders].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

/** Records placed before U6 carry no history: placement is reconstructed. */
export function normalizeOrder(order: OrderRecord): OrderRecord {
  return {
    ...order,
    statusHistory:
      order.statusHistory && order.statusHistory.length > 0
        ? order.statusHistory
        : [{ status: order.status, at: order.createdAt }],
  };
}

/**
 * Coerces the persisted `Order.statusHistory` JSON into the typed history.
 * The admin writes this blob to Postgres, so it can be null/legacy/corrupt;
 * an unusable value falls back to the order's placement event instead of
 * dropping the order. Unknown statuses are ignored rather than rendered.
 */
export function normalizeStatusHistory(
  value: unknown,
  fallbackStatus: OrderStatus,
  fallbackAt: string,
): OrderStatusEvent[] {
  const events: OrderStatusEvent[] = [];
  if (Array.isArray(value)) {
    for (const entry of value) {
      if (typeof entry !== "object" || entry === null) continue;
      const { status, at } = entry as { status?: unknown; at?: unknown };
      if (typeof status !== "string" || !isOrderStatus(status)) continue;
      if (typeof at !== "string" || Number.isNaN(Date.parse(at))) continue;
      events.push({ status, at });
    }
  }
  return events.length > 0 ? events : [{ status: fallbackStatus, at: fallbackAt }];
}

/** Admin notes are the same JSON column pattern as history; unreadable = none. */
export function normalizeNotes(value: unknown): OrderNote[] {
  if (!Array.isArray(value)) return [];
  const notes: OrderNote[] = [];
  for (const entry of value) {
    if (typeof entry !== "object" || entry === null) continue;
    const { id, body, at } = entry as { id?: unknown; body?: unknown; at?: unknown };
    if (typeof id !== "string" || typeof body !== "string" || typeof at !== "string") continue;
    notes.push({ id, body, at });
  }
  return notes;
}

/** The DB holds a payment state; the demo fulfilment state lives in history. */
export function orderStatusFromDb(status: string): OrderStatus {
  if (status === "CANCELLED" || status === "FAILED") return "Cancelled";
  return "Placed";
}

/** "12 Oct 2026" — the date column of the account order rows. */
export function formatOrderDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
