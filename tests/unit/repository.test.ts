import { beforeEach, describe, expect, it } from "vitest";

import { reviews } from "@/data/reviews";
import { products } from "@/lib/catalog";
import { getRepository, localRepository, repository, setRepository } from "@/lib/data/repository";
import { getProductConfig } from "@/lib/products/config";
import { defaultConfiguration } from "@/lib/products/configuration";
import { useCartStore } from "@/stores/cart-store";

const tee = getProductConfig("heavyweight-boxy-tee")!;

describe("single data repository", () => {
  beforeEach(() => {
    useCartStore.setState({ lines: [], drawerOpen: false, pulse: 0, hydrated: true });
    setRepository(localRepository);
  });

  it("reads products and reviews through one module", () => {
    expect(repository.products.list()).toEqual(products);
    expect(repository.products.bySlug(tee.slug)?.name).toBe(tee.name);
    expect(repository.reviews.list()).toEqual(reviews);
  });

  it("writes the cart through one module", () => {
    const id = repository.cart.add({
      slug: tee.slug,
      name: tee.name,
      configuration: defaultConfiguration(tee),
      thumbnail: "",
      qty: 2,
      unitCents: tee.priceCents,
    });
    expect(repository.cart.lines()).toHaveLength(1);
    expect(repository.cart.subtotalCents()).toBe(tee.priceCents * 2);
    repository.cart.setQty(id, 3);
    expect(repository.cart.subtotalCents()).toBe(tee.priceCents * 3);
    repository.cart.remove(id);
    expect(repository.cart.lines()).toHaveLength(0);
  });

  it("swaps implementations in one place without touching callers", () => {
    const stub = {
      ...localRepository,
      products: { list: () => [], bySlug: () => undefined },
    };
    setRepository(stub);
    expect(getRepository()).toBe(stub);
    expect(repository.products.list()).toEqual([]);
    setRepository(localRepository);
    expect(repository.products.list()).toEqual(products);
  });
});
