import type { OrderRecord } from "@/lib/checkout/order";

import type { AdminOrdersService, AdminOrdersWriteResult } from "@/lib/admin/orders-service";

/**
 * Server-backed admin orders seam. The `.tsx` screens only know
 * `AdminOrdersService`, so this is the Phase 10 swap the old localStorage
 * service anticipated: every read and write goes through an action that
 * starts with `requireAdmin()`, and the records come from Postgres.
 *
 * Dynamic imports keep the server-action/prisma graph out of unit tests that
 * import the local factory from `orders-service.ts`.
 */
export const serverAdminOrdersService: AdminOrdersService = {
  async listOrders(): Promise<OrderRecord[]> {
    const { listAdminOrdersServer } = await import("@/server/actions/admin-orders");
    return listAdminOrdersServer();
  },

  async getOrder(id): Promise<OrderRecord | null> {
    const { getAdminOrderServer } = await import("@/server/actions/admin-orders");
    return getAdminOrderServer(id);
  },

  async setOrderStatus(id, status): Promise<AdminOrdersWriteResult> {
    const { setAdminOrderStatusServer } = await import("@/server/actions/admin-orders");
    try {
      return await setAdminOrderStatusServer(id, status);
    } catch {
      return { ok: false, error: "That change failed. Sign in as an admin and try again." };
    }
  },

  async addOrderNote(id, body): Promise<AdminOrdersWriteResult> {
    const { addAdminOrderNoteServer } = await import("@/server/actions/admin-orders");
    try {
      return await addAdminOrderNoteServer(id, body);
    } catch {
      return { ok: false, error: "That note failed to save. Sign in as an admin and try again." };
    }
  },
};
