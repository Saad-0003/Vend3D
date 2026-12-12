import { describe, expect, it } from "vitest";

import { applyCatalogQuery, parseCatalogQuery, serializeCatalogQuery } from "@/lib/catalog-query";
import type { Product } from "@/lib/catalog";

const products: Product[] = [
  {
    id: "a",
    name: "Alpha Tee",
    priceCents: 2000,
    category: "Apparel",
    material: "Combed cotton",
    rating: 5,
    image: "",
    releasedAt: "2026-01-01",
    colorways: [{ name: "Onyx", hex: "#000000" }],
  },
  {
    id: "b",
    name: "Bravo Mug",
    priceCents: 3000,
    category: "Drinkware",
    material: "Glazed ceramic",
    rating: 4,
    image: "",
    releasedAt: "2026-03-01",
    colorways: [{ name: "Ivory", hex: "#ffffff" }],
  },
];

describe("catalog query", () => {
  it("filters by category, colour, material, price and text", () => {
    expect(applyCatalogQuery(products, { category: "Apparel" }).map((p) => p.id)).toEqual(["a"]);
    expect(applyCatalogQuery(products, { colors: ["Ivory"] }).map((p) => p.id)).toEqual(["b"]);
    expect(applyCatalogQuery(products, { materials: ["Glazed ceramic"] }).map((p) => p.id)).toEqual(["b"]);
    expect(applyCatalogQuery(products, { minPrice: 2500 }).map((p) => p.id)).toEqual(["b"]);
    expect(applyCatalogQuery(products, { maxPrice: 2500 }).map((p) => p.id)).toEqual(["a"]);
    expect(applyCatalogQuery(products, { query: "tee" }).map((p) => p.id)).toEqual(["a"]);
  });

  it("sorts by price and newest without mutating the input", () => {
    expect(applyCatalogQuery(products, { sort: "price-desc" }).map((p) => p.id)).toEqual(["b", "a"]);
    expect(applyCatalogQuery(products, { sort: "newest" }).map((p) => p.id)).toEqual(["b", "a"]);
    expect(products.map((p) => p.id)).toEqual(["a", "b"]);
  });

  it("round-trips through a shareable query string", () => {
    const query = parseCatalogQuery(
      new URLSearchParams("category=Drinkware&q=mug&color=Ivory&material=Glazed+ceramic&min=1000&max=4000&sort=price-asc"),
    );
    const decoded = parseCatalogQuery(new URLSearchParams(serializeCatalogQuery(query)));
    expect(decoded).toEqual(query);
  });
});
