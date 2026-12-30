import { beforeEach, expect, it, vi } from "vitest";
import { readAddressBook, saveAddressBook } from "@/server/actions/addresses";

const db = vi.hoisted(() => ({
  findUnique: vi.fn(), updateMany: vi.fn(), create: vi.fn(),
}));
const auth = vi.hoisted(() => ({ requireUser: vi.fn(), allow: vi.fn() }));
vi.mock("@/server/db", () => ({ prisma: { addressBook: db } }));
vi.mock("@/server/auth", () => ({ requireUser: auth.requireUser }));
vi.mock("@/server/rate-limit", () => ({
  allow: auth.allow, LIMITS: { profileUpdate: { max: 2, window: 10 } },
}));

beforeEach(() => {
  vi.resetAllMocks();
  auth.requireUser.mockResolvedValue({ id: "owner" });
  auth.allow.mockResolvedValue(true);
});

it("initializes a missing book and binds its first revision to the session", async () => {
  db.findUnique.mockResolvedValue(null);
  const empty = await readAddressBook();
  expect(db.findUnique).toHaveBeenCalledWith({ where: { userId: "owner" } });
  expect(empty).toEqual({ revision: 0, entries: [] });
  expect(await saveAddressBook({ ...empty, userId: "other" })).toEqual({ revision: 1, entries: [] });
  expect(db.create).toHaveBeenCalledWith({ data: { userId: "owner", entries: [] } });
});

it("requires the stored revision and the current account for updates", async () => {
  db.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
  const input = { entries: [], revision: 2, userId: "other" };
  expect(await saveAddressBook(input)).toEqual({ entries: [], revision: 3 });
  expect(db.updateMany).toHaveBeenCalledWith({
    where: { userId: "owner", revision: 2 },
    data: { entries: [], revision: { increment: 1 } },
  });
  await expect(saveAddressBook(input)).rejects.toThrow("Reload");
});

it("stops malformed or rate-limited writes before storage", async () => {
  await expect(saveAddressBook({ entries: [null], revision: 0 })).rejects.toThrow();
  auth.allow.mockResolvedValueOnce(false);
  await expect(saveAddressBook({ entries: [], revision: 0 })).rejects.toThrow("minute");
  expect(db.create).not.toHaveBeenCalled();
  expect(db.updateMany).not.toHaveBeenCalled();
});

it("stops unauthenticated reads and writes", async () => {
  auth.requireUser.mockRejectedValue(new Error("Sign in"));
  await expect(readAddressBook()).rejects.toThrow("Sign in");
  await expect(saveAddressBook({ entries: [], revision: 1 })).rejects.toThrow("Sign in");
  expect(db.findUnique).not.toHaveBeenCalled();
  expect(db.updateMany).not.toHaveBeenCalled();
});
