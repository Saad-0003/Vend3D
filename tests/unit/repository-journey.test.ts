import { expect, it, vi } from "vitest";
import { repository, getRepository, setRepository } from "@/lib/data/repository";
import { defaultConfiguration } from "@/lib/products/configuration";
import { getProductConfig } from "@/lib/products/config";
import { settleCart } from "@/stores/cart-store";
import { authService } from "@/lib/auth/service";

vi.mock("@/lib/backend-sync", () => ({ pushCart: vi.fn(async (lines) => lines) }));

it("keeps the active repository connected to the cart and reports amounts in cents", async () => {
  const current = getRepository();
  setRepository(current);
  const tee = getProductConfig("heavyweight-boxy-tee")!;
  expect(repository.products.bySlug(tee.slug)).toEqual(repository.products.list().find((product) => product.id === tee.slug));
  expect(repository.products.bySlug("missing")).toBeUndefined();
  expect(repository.reviews.list().length).toBeGreaterThan(0);
  expect(repository.orders.list()).toEqual([]);
  expect(repository.orders.byId("missing")).toBeUndefined();
  const line = { slug: tee.slug, configuration: defaultConfiguration(tee), qty: 2, thumbnail: "", name: tee.name, unitCents: tee.priceCents };
  const id = repository.cart.add(line);
  expect(repository.cart.subtotalCents()).toBe(2 * tee.priceCents);
  repository.cart.setQty(id, 4);
  expect(repository.cart.lines()[0]?.qty).toBe(4);
  repository.cart.remove(id);
  expect(repository.cart.lines()).toEqual([]);
  repository.cart.add(line);
  repository.cart.clear();
  await settleCart();
  expect(repository.cart.subtotalCents()).toBe(0);
});

it("relays declined sign-in and registration without creating a session", async () => {
  const input = { name: "Sample", email: "test@example.test", password: "example-only" };
  vi.spyOn(authService, "signIn").mockResolvedValue({ ok: false, error: "offline" });
  vi.spyOn(authService, "signUp").mockResolvedValue({ ok: false, error: "offline" });
  vi.spyOn(authService, "signOut").mockResolvedValue(undefined);
  expect(await repository.auth.signIn(input)).toBe(false);
  expect(await repository.auth.signUp(input)).toBe(false);
  await repository.auth.signOut();
  expect(repository.auth.currentUser()).toBeNull();
  vi.restoreAllMocks();
});
