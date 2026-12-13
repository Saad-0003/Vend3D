"use server";

import { z } from "zod";
import { Prisma } from "@prisma/client";

import {
  isOrderStatus,
  nextOrderStatuses,
  normalizeNotes,
  normalizeStatusHistory,
  orderStatusFromDb,
  type OrderNote,
  type OrderRecord,
  type OrderStatus,
  type OrderStatusEvent,
} from "@/lib/checkout/order";
import { requireAdmin } from "@/server/auth";
import { prisma } from "@/server/db";
import { toOrderRecord } from "@/server/order-records";

export type AdminOrderResult =
  | { ok: true; order: OrderRecord }
  | { ok: false; error: string };

const orderIdSchema = z.string().uuid();
const noteSchema = z
  .string()
  .trim()
  .min(1, "Write a note first")
  .max(500, "Keep notes under 500 characters");

/** Dashboard inputs: bounded DB orders plus a DB design count. */
export async function getAdminOverviewDataServer(): Promise<{
  orders: OrderRecord[];
  designCount: number;
}> {
  await requireAdmin();
  const [rows, designCount] = await Promise.all([
    prisma.order.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.design.count(),
  ]);
  return {
    orders: await Promise.all(rows.map(toOrderRecord)),
    designCount,
  };
}

/** Bounded read of every customer's orders — newest first. */
export async function listAdminOrdersServer(): Promise<OrderRecord[]> {
  await requireAdmin();
  const rows = await prisma.order.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return Promise.all(rows.map(toOrderRecord));
}

export async function getAdminOrderServer(id: string): Promise<OrderRecord | null> {
  await requireAdmin();
  if (!orderIdSchema.safeParse(id).success) return null;
  const row = await prisma.order.findUnique({ where: { id } });
  return row ? toOrderRecord(row) : null;
}

export async function setAdminOrderStatusServer(
  id: string,
  status: string,
): Promise<AdminOrderResult> {
  await requireAdmin();
  if (!orderIdSchema.safeParse(id).success) return { ok: false, error: "Unknown order." };
  if (!isOrderStatus(status)) return { ok: false, error: `Unknown status "${status}".` };

  const row = await prisma.order.findUnique({ where: { id } });
  if (!row) return { ok: false, error: "That order is no longer in the database." };

  const current = await toOrderRecord(row);
  const allowed = nextOrderStatuses(current.status);
  if (!allowed.includes(status)) {
    return {
      ok: false,
      error:
        allowed.length === 0
          ? `A ${current.status.toLowerCase()} order is final — it cannot move again.`
          : `From ${current.status} you can move to: ${allowed.join(", ")}.`,
    };
  }

  const history: OrderStatusEvent[] = [
    ...normalizeStatusHistory(row.statusHistory, orderStatusFromDb(row.status), row.createdAt.toISOString()),
    { status: status as OrderStatus, at: new Date().toISOString() },
  ];

  const updated = await prisma.order.update({
    where: { id },
    data: {
      statusHistory: history as unknown as Prisma.InputJsonValue,
      // Keep the coarse payment column in step with a cancellation so any
      // future DB-side filter agrees with the timeline.
      ...(status === "Cancelled" ? { status: "CANCELLED" } : {}),
    },
  });
  return { ok: true, order: await toOrderRecord(updated) };
}

export async function addAdminOrderNoteServer(
  id: string,
  body: string,
): Promise<AdminOrderResult> {
  await requireAdmin();
  if (!orderIdSchema.safeParse(id).success) return { ok: false, error: "Unknown order." };
  const parsed = noteSchema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Write a note first" };
  }

  const row = await prisma.order.findUnique({ where: { id } });
  if (!row) return { ok: false, error: "That order is no longer in the database." };

  const note: OrderNote = {
    id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    body: parsed.data,
    at: new Date().toISOString(),
  };
  const notes = [...normalizeNotes(row.notes), note];

  const updated = await prisma.order.update({
    where: { id },
    data: { notes: notes as unknown as Prisma.InputJsonValue },
  });
  return { ok: true, order: await toOrderRecord(updated) };
}
