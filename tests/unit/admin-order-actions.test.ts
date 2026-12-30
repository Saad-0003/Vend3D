import { beforeEach, expect, it, vi } from "vitest";
import { serverAdminOrdersService as service } from "@/lib/admin/server-orders-service";
import { getAdminOverviewDataServer } from "@/server/actions/admin-orders";

const fake = vi.hoisted(() => ({
  order: { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
  design: { count: vi.fn() },
  requireAdmin: vi.fn(),
  toOrderRecord: vi.fn(),
}));
vi.mock("@/server/db", () => ({ prisma: fake }));
vi.mock("@/server/auth", () => ({ requireAdmin: fake.requireAdmin }));
vi.mock("@/server/order-records", () => ({ toOrderRecord: fake.toOrderRecord }));

const id = crypto.randomUUID();
const row = { id, status: "PAID", createdAt: new Date(), notes: [], statusHistory: [] };

beforeEach(() => {
  vi.resetAllMocks();
  fake.order.findUnique.mockResolvedValue(row);
  fake.order.findMany.mockResolvedValue([row]);
  fake.order.update.mockImplementation(({ data }) => ({ ...row, ...data }));
  fake.toOrderRecord.mockImplementation((order) => ({ ...order, status: order.statusHistory.at(-1)?.status ?? "Placed" }));
  fake.design.count.mockResolvedValue(7);
});

it("bounds the dashboard and order list and looks up one selected order", async () => {
  expect(await getAdminOverviewDataServer()).toMatchObject({ designCount: 7, orders: [{ id }] });
  expect(await service.listOrders()).toMatchObject([{ id }]);
  expect(fake.order.findMany).toHaveBeenCalledWith({ orderBy: { createdAt: "desc" }, take: 200 });
  expect(await service.getOrder(id)).toMatchObject({ id });
  expect(await service.getOrder("invalid")).toBeNull();
  expect(fake.order.findUnique).toHaveBeenCalledTimes(1);
});

it("keeps the timeline and cancellation status consistent", async () => {
  expect(await service.setOrderStatus(id, "Cancelled")).toMatchObject({ ok: true, order: { status: "Cancelled" } });
  expect(fake.order.update).toHaveBeenCalledWith({
    where: { id },
    data: { status: "CANCELLED", statusHistory: expect.arrayContaining([expect.objectContaining({ status: "Cancelled" })]) },
  });
});

it("blocks skipped steps, terminal changes and empty notes", async () => {
  expect((await service.setOrderStatus(id, "Delivered")).ok).toBe(false);
  fake.toOrderRecord.mockReturnValueOnce({ status: "Delivered" });
  expect((await service.setOrderStatus(id, "Processing")).ok).toBe(false);
  expect((await service.addOrderNote(id, " ")).ok).toBe(false);
  expect(fake.order.update).not.toHaveBeenCalled();
});

it("trims a valid admin note and rejects stale orders", async () => {
  expect(await service.addOrderNote(id, "  Check artwork  ")).toMatchObject({
    ok: true, order: { notes: [{ body: "Check artwork" }] },
  });
  fake.order.findUnique.mockResolvedValue(null);
  expect(await service.getOrder(id)).toBeNull();
  expect((await service.addOrderNote(id, "Check artwork")).ok).toBe(false);
  expect((await service.setOrderStatus(id, "Processing")).ok).toBe(false);
});

it("blocks reads and surfaces failed writes when admin access expires", async () => {
  fake.requireAdmin.mockRejectedValue(new Error("Sign in"));
  await expect(service.listOrders()).rejects.toThrow("Sign in");
  expect((await service.addOrderNote(id, "Retry")).ok).toBe(false);
  expect((await service.setOrderStatus(id, "Processing")).ok).toBe(false);
  expect(fake.order.findMany).not.toHaveBeenCalled();
  expect(fake.order.update).not.toHaveBeenCalled();
});
