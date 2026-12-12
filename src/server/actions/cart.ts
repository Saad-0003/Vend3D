"use server";

import { z } from "zod";
import { Prisma } from "@prisma/client";

import { configurationSchema } from "@/lib/products/configuration";
import type { CartLine } from "@/stores/cart-store";
import { requireUser } from "@/server/auth";
import { prisma } from "@/server/db";
import { uploadThumbnail } from "@/server/supabase-admin";

const lineSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  name: z.string().min(1),
  configuration: configurationSchema,
  thumbnail: z.string().max(8_000_000).default(""),
  qty: z.number().int().min(1).max(10),
  unitCents: z.number().int().min(0),
});

export async function getCartServer(): Promise<CartLine[] | null> {
  let userId: string;
  try {
    userId = (await requireUser()).id;
  } catch {
    return null;
  }
  const rows = await prisma.cartItem.findMany({
    where: { userId },
    orderBy: { addedAt: "asc" },
    include: { product: true, design: true },
  });
  const lines: CartLine[] = [];
  for (const row of rows) {
    const config = row.design ? configurationSchema.safeParse(row.design.config) : null;
    if (!config?.success) continue;
    lines.push({
      id: row.id,
      slug: row.product.slug,
      name: row.product.name,
      configuration: config.data,
      thumbnail: row.design?.thumbnailUrl ?? "",
      qty: row.quantity,
      unitCents: row.unitPriceCents,
    });
  }
  return lines;
}

/**
 * Full-document sync for the demo: the browser mirror is authoritative while
 * signed in, so each local mutation pushes the whole cart. A Design row stores
 * the configuration because CartItem has no config column in the MVP schema.
 */
export async function syncCartServer(input: unknown): Promise<CartLine[] | null> {
  const parsed = z.array(lineSchema).safeParse(input);
  if (!parsed.success) return null;
  let userId: string;
  try {
    userId = (await requireUser()).id;
  } catch {
    return null;
  }

  const result: CartLine[] = [];
  await prisma.$transaction(async (tx) => {
    await tx.cartItem.deleteMany({ where: { userId } });
    for (const line of parsed.data) {
      const product = await tx.product.findUnique({ where: { slug: line.slug } });
      if (!product) continue;
      const design = await tx.design.create({
        data: {
          userId,
          productId: product.id,
          name: `Cart · ${line.name}`.slice(0, 50),
          config: line.configuration as unknown as Prisma.InputJsonValue,
        },
      });
      const thumbnailUrl = line.thumbnail
        ? (await uploadThumbnail(userId, `cart-${design.id}`, line.thumbnail)) ?? ""
        : "";
      if (thumbnailUrl) {
        await tx.design.update({ where: { id: design.id }, data: { thumbnailUrl } });
      }
      const item = await tx.cartItem.create({
        data: {
          userId,
          productId: product.id,
          designId: design.id,
          quantity: line.qty,
          unitPriceCents: line.unitCents,
        },
      });
      result.push({
        id: item.id,
        slug: product.slug,
        name: product.name,
        configuration: line.configuration,
        thumbnail: thumbnailUrl,
        qty: item.quantity,
        unitCents: item.unitPriceCents,
      });
    }
  });
  return result;
}

export async function clearCartServer(): Promise<void> {
  try {
    await prisma.cartItem.deleteMany({ where: { userId: (await requireUser()).id } });
  } catch {
    // Signed-out calls are no-ops; the local mirror still clears.
  }
}
