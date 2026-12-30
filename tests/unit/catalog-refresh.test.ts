import { expect, it, vi } from "vitest";
import { useCatalogStore } from "@/stores/catalog-store";
import { listServerProducts } from "@/server/actions/catalog";
import type { ServerProduct } from "@/lib/catalog-server";

vi.mock("@/server/actions/catalog", () => ({ listServerProducts: vi.fn() }));

it("ignores a delayed catalog response after the newer request resolved", async () => {
  let finish!: (rows: ServerProduct[]) => void;
  vi.mocked(listServerProducts).mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }))
    .mockResolvedValueOnce([]);
  const earlier = useCatalogStore.getState().hydrate();
  await vi.waitFor(() => expect(listServerProducts).toHaveBeenCalledTimes(1));
  await useCatalogStore.getState().hydrate();
  const current = useCatalogStore.getState().products;
  finish([]);
  await earlier;
  expect(useCatalogStore.getState().products).toBe(current);
});
