import type { CatalogProductDraft, CatalogWriteResult } from "@/lib/admin/catalog-service";
import type { AdminProduct } from "@/lib/admin/product-schema";
import { centsToDollars } from "@/lib/admin/product-schema";
import type { AdminProductStatus } from "@/lib/admin/product-schema";
import type { ProfileUpdateInput, ProfileUpdateResult } from "@/lib/auth/schemas";
import type { CartLine } from "@/stores/cart-store";
import type { DesignDTO } from "@/lib/design-dto";
import type { OrderRecord } from "@/stores/orders-store";

/**
 * Client-side bridge to the database seam. Every call is a dynamic import so
 * unit tests without a database keep working against the browser-local mirror;
 * failures are swallowed because the local store remains usable offline.
 */

export async function pullDesigns(): Promise<DesignDTO[] | null> {
  try {
    const { listDesignsServer } = await import("@/server/actions/designs");
    return await listDesignsServer();
  } catch {
    return null;
  }
}

export async function pushSaveDesign(input: {
  requestId?: string;
  name: string;
  slug: string;
  productName: string;
  configuration: unknown;
  thumbnail: string;
}): Promise<DesignDTO | null> {
  try {
    const { saveDesignServer } = await import("@/server/actions/designs");
    const result = await saveDesignServer(input);
    return result.ok ? result.design : null;
  } catch {
    return null;
  }
}

export async function pushRenameDesign(id: string, name: string): Promise<DesignDTO | null> {
  try {
    const { renameDesignServer } = await import("@/server/actions/designs");
    const result = await renameDesignServer({ id, name });
    return result.ok ? result.design : null;
  } catch {
    return null;
  }
}

export async function pushDuplicateDesign(id: string): Promise<DesignDTO | null> {
  try {
    const { duplicateDesignServer } = await import("@/server/actions/designs");
    const result = await duplicateDesignServer(id);
    return result.ok ? result.design : null;
  } catch {
    return null;
  }
}

export async function pushDeleteDesign(id: string): Promise<boolean> {
  try {
    const { deleteDesignServer } = await import("@/server/actions/designs");
    return (await deleteDesignServer(id)).ok;
  } catch {
    return false;
  }
}

export async function pullCart(): Promise<CartLine[] | null> {
  try {
    const { getCartServer } = await import("@/server/actions/cart");
    return await getCartServer();
  } catch {
    return null;
  }
}

export async function pushCart(lines: CartLine[]): Promise<CartLine[] | null> {
  try {
    const { syncCartServer } = await import("@/server/actions/cart");
    // Older carts can contain full-resolution PNGs. Reserve room in the 1 MiB
    // action body for designs and omit only optional previews over budget.
    let remaining = 768 * 1024;
    const payload = lines.map((line) => {
      if (line.thumbnail.length > remaining) return { ...line, thumbnail: "" };
      remaining -= line.thumbnail.length;
      return line;
    });
    return await syncCartServer(payload);
  } catch {
    return null;
  }
}

export async function pullOrders(): Promise<OrderRecord[] | null> {
  try {
    const { listOrdersServer } = await import("@/server/actions/orders");
    return await listOrdersServer();
  } catch {
    return null;
  }
}


/**
 * `null` means the server could not be reached (browser-local mode or offline),
 * so the store falls back to its local mirror. A real rejection comes back as
 * `{ ok: false, error }` and is surfaced verbatim.
 */
export async function pushProfileUpdate(
  input: ProfileUpdateInput,
): Promise<ProfileUpdateResult | null> {
  try {
    const { updateProfile } = await import("@/server/actions/profile");
    return await updateProfile(input);
  } catch {
    return null;
  }
}

function toServerDraft(draft: CatalogProductDraft) {
  return {
    name: draft.name,
    slug: draft.slug,
    category: draft.category,
    description: draft.description,
    price: centsToDollars(draft.priceCents),
    status: draft.status,
    parts: draft.parts,
    decalZones: draft.decalZones,
    engraveEnabled: draft.engraveEnabled,
    model: draft.model ?? null,
    cardImage: draft.cardImage ?? null,
    fallbackImage: draft.fallbackImage,
  };
}

export async function pullAdminProducts(): Promise<AdminProduct[] | null> {
  try {
    const { listAdminProductsServer } = await import("@/server/actions/admin-products");
    return await listAdminProductsServer();
  } catch {
    return null;
  }
}

export async function pushAdminProductCreate(draft: CatalogProductDraft): Promise<CatalogWriteResult> {
  try {
    const { createAdminProductServer } = await import("@/server/actions/admin-products");
    return await createAdminProductServer(toServerDraft(draft));
  } catch {
    return { ok: false, error: "Could not confirm this change. Check the product list before retrying." };
  }
}

export async function pushAdminProductUpdate(id: string, draft: CatalogProductDraft): Promise<CatalogWriteResult> {
  try {
    const { updateAdminProductServer } = await import("@/server/actions/admin-products");
    return await updateAdminProductServer(id, toServerDraft(draft));
  } catch {
    return { ok: false, error: "Could not confirm this change. Check the product list before retrying." };
  }
}

export async function pushAdminProductStatus(id: string, status: AdminProductStatus): Promise<CatalogWriteResult> {
  try {
    const { setProductStatusServer } = await import("@/server/actions/admin-products");
    return await setProductStatusServer(id, status);
  } catch {
    return { ok: false, error: "Could not confirm this change. Check the product list before retrying." };
  }
}
