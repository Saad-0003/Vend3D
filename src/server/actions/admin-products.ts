"use server";

import { revalidateTag } from "next/cache";
import { z } from "zod";
import { Prisma, type ProductCategory } from "@prisma/client";

import type { AdminProduct, AdminProductStatus } from "@/lib/admin/product-schema";
import {
  adminCustomizationSchema,
  adminProductFormSchema,
  dbCategoryFor,
  dollarsToCents,
} from "@/lib/admin/product-schema";
import { requireAdmin } from "@/server/auth";
import { prisma } from "@/server/db";
import { allow, LIMITS } from "@/server/rate-limit";
import { uploadModel, uploadThumbnail } from "@/server/supabase-admin";

const draftSchema = adminProductFormSchema.and(adminCustomizationSchema).and(
  z.object({
    model: z.object({ dataUrl: z.string().max(20_000_000) }).nullable().optional(),
    cardImage: z.object({ dataUrl: z.string().max(8_000_000) }).nullable().optional(),
    fallbackImage: z.string().optional(),
  }),
);

export type AdminProductResult = { ok: true; product: AdminProduct } | { ok: false; error: string };

function toAdminProduct(row: {
  id: string;
  slug: string;
  name: string;
  description: string;
  basePriceCents: number;
  category: ProductCategory;
  active: boolean;
  previewImageUrl: string;
  modelUrl: string;
  customizableZones: Prisma.JsonValue;
  updatedAt: Date;
}): AdminProduct {
  const zones = (row.customizableZones ?? {}) as {
    draft?: boolean;
    customization?: unknown;
    parts?: string[];
    decalZones?: string[];
    engraveZones?: string[];
  };
  const customization = adminCustomizationSchema.safeParse(zones.customization);
  const category = ({ SHIRT: "Apparel", MUG: "Drinkware", CAP: "Headwear", BOTTLE: "Bottle", OTHER: "Apparel" } as const)[row.category];
  return {
    id: row.slug,
    slug: row.slug,
    name: row.name,
    description: row.description,
    category,
    priceCents: row.basePriceCents,
    status: row.active ? "active" : zones.draft === true ? "draft" : "archived",
    updatedAt: row.updatedAt.toISOString(),
    parts: (zones.parts ?? []).map((part) => ({
      id: part,
      label: part,
      color: "#c6f135",
      meshNames: [part],
      finishable: false,
      gloss: [0, 100],
    })),
    decalZones: (zones.decalZones ?? []).map((zone, index) => ({
      id: zone,
      label: zone,
      partId: zones.parts?.[0] ?? `part-${index + 1}`,
    })),
    engraveEnabled: (zones.engraveZones?.length ?? 0) > 0,
    ...(customization.success ? customization.data : {}),
    fallbackImage: row.previewImageUrl,
    cardImage: row.previewImageUrl.startsWith("data:")
      ? { name: "card", sizeBytes: 0, dataUrl: row.previewImageUrl }
      : undefined,
    model: row.modelUrl.startsWith("data:")
      ? { name: "model", sizeBytes: 0, dataUrl: row.modelUrl }
      : undefined,
  };
}

function zonesFor(draft: z.infer<typeof draftSchema>): Prisma.InputJsonValue {
  return {
    draft: draft.status === "draft",
    customization: adminCustomizationSchema.parse(draft),
    parts: draft.parts.map((part) => part.id),
    decalZones: draft.decalZones.map((zone) => zone.id),
    engraveZones: draft.engraveEnabled ? draft.parts.map((part) => part.id) : [],
    extras: [],
  } as unknown as Prisma.InputJsonValue;
}

async function assetsFor(userId: string, slug: string, draft: z.infer<typeof draftSchema>) {
  const modelUrl = draft.model?.dataUrl
    ? (await uploadModel(userId, slug, draft.model.dataUrl)) ?? ""
    : "";
  const imageUrl = draft.cardImage?.dataUrl
    ? (await uploadThumbnail(userId, `admin-${slug}`, draft.cardImage.dataUrl)) ?? ""
    : draft.fallbackImage ?? "";
  if ((draft.model && !modelUrl) || (draft.cardImage && !imageUrl)) {
    return null;
  }
  return { modelUrl, imageUrl };
}

export async function listAdminProductsServer(): Promise<AdminProduct[]> {
  try {
    await requireAdmin();
  } catch {
    return [];
  }
  const rows = await prisma.product.findMany({ orderBy: { createdAt: "asc" }, take: 500 });
  return rows.map(toAdminProduct);
}

export async function createAdminProductServer(input: unknown): Promise<AdminProductResult> {
  const parsed = draftSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Check the product fields and try again." };
  let userId: string;
  try {
    userId = (await requireAdmin()).id;
  } catch {
    return { ok: false, error: "You need admin access to create products." };
  }
  if (!(await allow(`admin:${userId}`, LIMITS.adminMutation.max, LIMITS.adminMutation.window))) {
    return { ok: false, error: "Too many admin changes. Try again in a minute." };
  }
  const existing = await prisma.product.findUnique({ where: { slug: parsed.data.slug } });
  if (existing) return { ok: false, error: "That slug is already in use." };
  const assets = await assetsFor(userId, parsed.data.slug, parsed.data);
  if (!assets) return { ok: false, error: "Upload failed. Check your files and try again." };
  const cents = dollarsToCents(parsed.data.price);
  if (!cents.ok) return { ok: false, error: cents.error };
  const row = await prisma.product.create({
    data: {
      slug: parsed.data.slug,
      name: parsed.data.name,
      description: parsed.data.description,
      category: dbCategoryFor(parsed.data.category),
      basePriceCents: cents.cents,
      active: parsed.data.status === "active",
      previewImageUrl: assets.imageUrl || "/products/heavyweight-boxy-tee.png",
      modelUrl: assets.modelUrl || "/models/shirt.glb",
      customizableZones: zonesFor(parsed.data),
    },
  });
  revalidateTag("products");
  return { ok: true, product: toAdminProduct(row) };
}

export async function updateAdminProductServer(slug: string, input: unknown): Promise<AdminProductResult> {
  if (!z.string().min(1).safeParse(slug).success) return { ok: false, error: "Invalid product." };
  const parsed = draftSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Check the product fields and try again." };
  let userId: string;
  try {
    userId = (await requireAdmin()).id;
  } catch {
    return { ok: false, error: "You need admin access to edit products." };
  }
  if (!(await allow(`admin:${userId}`, LIMITS.adminMutation.max, LIMITS.adminMutation.window))) {
    return { ok: false, error: "Too many admin changes. Try again in a minute." };
  }
  const cents = dollarsToCents(parsed.data.price);
  if (!cents.ok) return { ok: false, error: cents.error };
  const current = await prisma.product.findUnique({ where: { slug }, select: { category: true } });
  if (!current) return { ok: false, error: "That product no longer exists." };
  const assets = await assetsFor(userId, slug, parsed.data);
  if (!assets) return { ok: false, error: "Upload failed. Check your files and try again." };
  const row = await prisma.product.update({
    where: { slug },
    data: {
      name: parsed.data.name,
      description: parsed.data.description,
      category: dbCategoryFor(parsed.data.category, current.category),
      basePriceCents: cents.cents,
      active: parsed.data.status === "active",
      previewImageUrl: assets.imageUrl || undefined,
      modelUrl: assets.modelUrl || undefined,
      customizableZones: zonesFor(parsed.data),
    },
  });
  revalidateTag("products");
  return { ok: true, product: toAdminProduct(row) };
}

export async function setProductStatusServer(slug: string, status: AdminProductStatus): Promise<AdminProductResult> {
  if (!z.string().min(1).safeParse(slug).success || !z.enum(["draft", "active", "archived"]).safeParse(status).success) {
    return { ok: false, error: "Invalid product or status." };
  }
  let userId: string;
  try {
    userId = (await requireAdmin()).id;
  } catch {
    return { ok: false, error: "You need admin access to change products." };
  }
  if (!(await allow(`admin:${userId}`, LIMITS.adminMutation.max, LIMITS.adminMutation.window))) {
    return { ok: false, error: "Too many admin changes. Try again in a minute." };
  }
  const current = await prisma.product.findUnique({ where: { slug }, select: { customizableZones: true } });
  if (!current) return { ok: false, error: "That product no longer exists." };
  const zones = current.customizableZones;
  if (!zones || Array.isArray(zones) || typeof zones !== "object") {
    return { ok: false, error: "Check the product customization settings before changing status." };
  }
  const row = await prisma.product.update({
    where: { slug },
    data: { active: status === "active", customizableZones: { ...zones, draft: status === "draft" } },
  });
  revalidateTag("products");
  return { ok: true, product: toAdminProduct(row) };
}
