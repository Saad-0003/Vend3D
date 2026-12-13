import { catalogAdminService } from "@/lib/admin/catalog-service";
import { computeAdminOverview, type AdminOverview } from "@/lib/admin/overview";
import type { AdminService } from "@/lib/admin/service";

/**
 * DB-backed admin dashboard seam. Orders and designs come from Postgres via a
 * `requireAdmin()` action; the product count still reads the catalog seam, which
 * is local-first until the catalog migration lands.
 */
export const serverAdminService: AdminService = {
  async getOverview(): Promise<AdminOverview> {
    const [{ orders, designCount }, products] = await Promise.all([
      (async () => {
        const { getAdminOverviewDataServer } = await import("@/server/actions/admin-orders");
        return getAdminOverviewDataServer();
      })(),
      catalogAdminService.listProducts(),
    ]);
    return computeAdminOverview({ orders, designCount, products });
  },
};
