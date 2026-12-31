"use server";

import { createHash } from "node:crypto";
import { z } from "zod";
import { Prisma, type Product } from "@prisma/client";

import {
  CART_DESIGN_PREFIX,
  cartDesignName,
  matchCartDesigns,
  unusedCartDesignIds,
} from "@/lib/cart/cart-designs";
import { configurationSchema } from "@/lib/products/configuration";
import { configurationKey } from "@/lib/products/customization";
import type { CartLine } from "@/stores/cart-store";
import { artworkUrl } from "@/server/artwork";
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
    take: 50,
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
      unitCents: row.product.basePriceCents,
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
  let userId: string;
  try {
    userId = (await requireUser()).id;
  } catch {
    return null;
  }

  const parsed = z.array(lineSchema).max(50).safeParse(input);
  if (!parsed.success || new Set(parsed.data.map((line) => line.id)).size !== parsed.data.length ||
    parsed.data.some((line) => line.configuration.slug !== line.slug)) return null;
  const assets = new Set(parsed.data.map((line) => line.configuration.decal?.assetId));
  for (const id of assets) {
    if (id && !await artworkUrl(userId, id)) return null;
  }
  // Resolve products and reusable designs outside the transaction. A repeated
  // sync must update the existing "Cart · …" rows, not add new ones.
  const products = new Map<string, Product>();
  const slugs = [...new Set(parsed.data.map((line) => line.slug))];
  for (const product of await prisma.product.findMany({ where: { slug: { in: slugs }, active: true } })) {
    products.set(product.slug, product);
  }
  if (products.size !== slugs.length) return null;
  const existing = await prisma.design.findMany({
    take: 100,
    where: { userId, name: { startsWith: CART_DESIGN_PREFIX } },
  });
  const allocations = matchCartDesigns(
    parsed.data,
    existing,
    (slug) => products.get(slug)?.id,
    (config) => {
      const parsedConfig = configurationSchema.safeParse(config);
      return parsedConfig.success ? parsedConfig.data : null;
    },
  );

  // Storage uploads are network calls and can take seconds for a stage
  // snapshot. Doing them inside the interactive transaction made Prisma time
  // out (P2028) and left the server cart empty. Precompute URLs first.
  const thumbnails = await Promise.all(
    parsed.data.map(async (line, index) => {
      const reused = allocations[index];
      if (reused?.thumbnailUrl) return reused.thumbnailUrl;
      if (!line.thumbnail) return "";
      const key = `cart-${createHash("sha256")
        .update(configurationKey(line.configuration))
        .digest("hex")
        .slice(0, 24)}`;
      // An unavailable preview bucket must not block a valid cart write.
      return (await uploadThumbnail(userId, key, line.thumbnail).catch(() => null)) ?? "";
    }),
  );

  const result: CartLine[] = [];
  await prisma.$transaction(async (tx) => {
    await tx.cartItem.deleteMany({ where: { userId } });

    const usedDesignIds = new Set<string>();
    for (const [index, line] of parsed.data.entries()) {
      const product = products.get(line.slug);
      if (!product) continue;
      const config = line.configuration as unknown as Prisma.InputJsonValue;
      const thumbnailUrl = thumbnails[index] ?? "";
      let design = allocations[index] ?? null;
      if (design) {
        await tx.design.update({
          where: { id: design.id, userId },
          data: { name: cartDesignName(line.name), config, thumbnailUrl },
        });
      } else {
        design = await tx.design.create({
          data: {
            userId,
            productId: product.id,
            name: cartDesignName(line.name),
            config,
            thumbnailUrl,
          },
        });
      }

      usedDesignIds.add(design.id);
      const item = await tx.cartItem.create({
        data: {
          ...(z.string().uuid().safeParse(line.id).success ? { id: line.id } : {}),
          userId,
          productId: product.id,
          designId: design.id,
          quantity: line.qty,
          unitPriceCents: product.basePriceCents,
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
  }, { maxWait: 10_000, timeout: 30_000 });
  return result;
}

export async function clearCartServer(): Promise<void> {
  try {
    await prisma.cartItem.deleteMany({ where: { userId: (await requireUser()).id } });
  } catch {
    // Signed-out calls are no-ops; the local mirror still clears.
  }
}
