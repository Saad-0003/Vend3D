"use server";

import { z } from "zod";
import { Prisma, type Product } from "@prisma/client";

import {
  CART_DESIGN_PREFIX,
  cartDesignName,
  matchCartDesigns,
  unusedCartDesignIds,
} from "@/lib/cart/cart-designs";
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

    // Resolve every product and reusable design before writing: a repeated
    // sync of an unchanged cart must update the existing "Cart · …" rows
    // rather than add new ones to the user's design library.
    const products = new Map<string, Product>();
    for (const line of parsed.data) {
      if (products.has(line.slug)) continue;
      const product = await tx.product.findUnique({ where: { slug: line.slug } });
      if (product) products.set(line.slug, product);
    }
    const existing = await tx.design.findMany({
      where: { userId, name: { startsWith: CART_DESIGN_PREFIX } },
    });
    const usedDesignIds = new Set<string>();
    const allocations = matchCartDesigns(
      parsed.data,
      existing,
      (slug) => products.get(slug)?.id,
      (config) => {
        const parsedConfig = configurationSchema.safeParse(config);
        return parsedConfig.success ? parsedConfig.data : null;
      },
    );

    for (const [index, line] of parsed.data.entries()) {
      const product = products.get(line.slug);
      if (!product) continue;
      const config = line.configuration as unknown as Prisma.InputJsonValue;
      let design = allocations[index] ?? null;
      if (design) {
        await tx.design.update({
          where: { id: design.id },
          data: { name: cartDesignName(line.name), config },
        });
      } else {
        design = await tx.design.create({
          data: {
            userId,
            productId: product.id,
            name: cartDesignName(line.name),
            config,
          },
        });
      }

      // A reused row keeps the thumbnail it already uploaded; upload only
      // when the line carries a snapshot we have not stored yet.
      let thumbnailUrl = design.thumbnailUrl ?? "";
      if (!thumbnailUrl && line.thumbnail) {
        thumbnailUrl = (await uploadThumbnail(userId, `cart-${design.id}`, line.thumbnail)) ?? "";
        if (thumbnailUrl) {
          await tx.design.update({ where: { id: design.id }, data: { thumbnailUrl } });
        }
      }

      usedDesignIds.add(design.id);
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

    // Removing or changing a cart line leaves its support design behind. Drop
    // those rows so the user's library only holds designs they saved.
    const orphans = unusedCartDesignIds(existing, usedDesignIds);
    if (orphans.length > 0) {
      await tx.design.deleteMany({ where: { id: { in: orphans }, userId } });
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
