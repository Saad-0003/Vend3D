"use server";

import { z } from "zod";
import { Prisma, type Design } from "@prisma/client";

import { isCartDesignName } from "@/lib/cart/cart-designs";
import type { DesignDTO } from "@/lib/design-dto";
import { configurationSchema } from "@/lib/products/configuration";
import { artworkUrl } from "@/server/artwork";
import { requireUser } from "@/server/auth";
import { prisma } from "@/server/db";
import { allow, LIMITS } from "@/server/rate-limit";
import { uploadThumbnail } from "@/server/supabase-admin";

const saveSchema = z.object({
  requestId: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(50),
  slug: z.string().min(1).max(80),
  productName: z.string().min(1).max(80),
  configuration: configurationSchema,
  thumbnail: z.string().max(8_000_000).default(""),
});

const renameSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(50),
});

const idSchema = z.string().uuid();

export type DesignResult = { ok: true; design: DesignDTO } | { ok: false; error: string };

async function productFor(slug: string) {
  return prisma.product.findUnique({ where: { slug }, select: { id: true, name: true } });
}

async function toDTO(row: Design, productName: string): Promise<DesignDTO | null> {
  const parsed = configurationSchema.safeParse(row.config);
  if (!parsed.success) return null;
  return {
    id: row.id,
    name: row.name,
    slug: parsed.data.slug,
    productName,
    configuration: parsed.data,
    thumbnail: row.thumbnailUrl ?? "",
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listDesignsServer(): Promise<DesignDTO[]> {
  let userId: string;
  try {
    userId = (await requireUser()).id;
  } catch {
    return [];
  }
  const rows = await prisma.design.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    take: 100,
    include: { product: { select: { name: true } } },
  });
  const out = await Promise.all(
    rows
      .filter((row) => !isCartDesignName(row.name))
      .map((row) => toDTO(row, row.product.name)),
  );
  return out.filter((design): design is DesignDTO => design !== null);
}

export async function saveDesignServer(input: {
  requestId?: string;
  name: string;
  slug: string;
  productName: string;
  configuration: unknown;
  thumbnail: string;
}): Promise<DesignResult> {
  let userId: string;
  try {
    userId = (await requireUser()).id;
  } catch {
    return { ok: false, error: "Your session expired. Sign in again to save." };
  }
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Check the design name and configuration." };
  if (!(await allow(`design:save:${userId}`, LIMITS.designSave.max, LIMITS.designSave.window))) {
    return { ok: false, error: "Too many saves. Try again in a minute." };
  }
  const asset = parsed.data.configuration.decal?.assetId;
  if (asset && !await artworkUrl(userId, asset)) return { ok: false, error: "Reconnect your artwork and try again." };
  const product = await productFor(parsed.data.slug);
  if (!product) return { ok: false, error: "That product is not in the store catalog yet." };

  const requestId = parsed.data.requestId;
  if (requestId) {
    const existing = await prisma.design.findFirst({ where: { id: requestId, userId, productId: product.id } });
    if (existing) {
      const design = await toDTO(existing, product.name);
      return design ? { ok: true, design } : { ok: false, error: "Check the saved design." };
    }
  }
  const row = await prisma.design.create({
    data: {
      ...(requestId ? { id: requestId } : {}),
      userId,
      productId: product.id,
      name: parsed.data.name,
      config: parsed.data.configuration as unknown as Prisma.InputJsonValue,
    },
  });
  const thumbnailUrl = parsed.data.thumbnail
    ? (await uploadThumbnail(userId, row.id, parsed.data.thumbnail)) ?? ""
    : "";
  if (thumbnailUrl) await prisma.design.update({ where: { id: row.id, userId }, data: { thumbnailUrl } });
  const dto = await toDTO({ ...row, thumbnailUrl }, product.name);
  if (!dto) return { ok: false, error: "The saved design could not be read back." };
  return { ok: true, design: dto };
}

export async function renameDesignServer(input: { id: string; name: string }): Promise<DesignResult> {
  let userId: string;
  try {
    userId = (await requireUser()).id;
  } catch {
    return { ok: false, error: "Your session expired. Sign in again." };
  }
  const parsed = renameSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Name must be 1–50 characters." };
  const updated = await prisma.design.updateMany({
    where: { id: parsed.data.id, userId },
    data: { name: parsed.data.name },
  });
  if (updated.count !== 1) return { ok: false, error: "That design is not in your library." };
  const row = await prisma.design.findUnique({
    where: { id: parsed.data.id, userId },
    include: { product: { select: { name: true } } },
  });
  if (!row) return { ok: false, error: "That design no longer exists." };
  const dto = await toDTO(row, row.product.name);
  if (!dto) return { ok: false, error: "That design could not be read." };
  return { ok: true, design: dto };
}

export async function duplicateDesignServer(id: string): Promise<DesignResult> {
  let userId: string;
  try {
    userId = (await requireUser()).id;
  } catch {
    return { ok: false, error: "Your session expired. Sign in again." };
  }
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return { ok: false, error: "Invalid design id." };
  const source = await prisma.design.findFirst({ where: { id: parsed.data, userId } });
  if (!source) return { ok: false, error: "That design is not in your library." };
  const config = configurationSchema.safeParse(source.config);
  if (!config.success) return { ok: false, error: "That design has an unsupported configuration." };
  const copy = await prisma.design.create({
    data: {
      userId,
      productId: source.productId,
      name: `${source.name} copy`.slice(0, 50),
      config: config.data as unknown as Prisma.InputJsonValue,
      thumbnailUrl: source.thumbnailUrl,
    },
  });
  const product = await prisma.product.findUnique({
    where: { id: source.productId },
    select: { name: true },
  });
  const dto = await toDTO(copy, product?.name ?? "Product");
  if (!dto) return { ok: false, error: "The copy could not be read back." };
  return { ok: true, design: dto };
}

export async function deleteDesignServer(id: string): Promise<{ ok: boolean; error?: string }> {
  let userId: string;
  try {
    userId = (await requireUser()).id;
  } catch {
    return { ok: false, error: "Your session expired. Sign in again." };
  }
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return { ok: false, error: "Invalid design id." };
  const removed = await prisma.design.deleteMany({ where: { id: parsed.data, userId } });
  if (removed.count !== 1) return { ok: false, error: "That design is not in your library." };
  // Duplicates and order snapshots can still share this image.
  return { ok: true };
}
