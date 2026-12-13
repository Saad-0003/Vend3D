import { describe, expect, it } from "vitest";

import { isNavActive } from "@/components/shared/nav-links";

const TABS = ["/shop", "/studio", "/designs"] as const;

/** Exactly one tab is current for any storefront URL, or none off-nav. */
function activeTabs(pathname: string): string[] {
  return TABS.filter((href) => isNavActive(href, pathname));
}

describe("isNavActive", () => {
  it("marks Shop on the catalog and its legacy index", () => {
    expect(activeTabs("/shop")).toEqual(["/shop"]);
    expect(activeTabs("/products")).toEqual(["/shop"]);
  });

  it("marks Studio on the hub, the product studio and the legacy customize path", () => {
    expect(activeTabs("/studio")).toEqual(["/studio"]);
    expect(activeTabs("/products/structured-6-panel-cap")).toEqual(["/studio"]);
    expect(activeTabs("/customize/structured-6-panel-cap")).toEqual(["/studio"]);
  });

  it("keeps Designs exact", () => {
    expect(activeTabs("/designs")).toEqual(["/designs"]);
    expect(activeTabs("/designs/anything")).toEqual([]);
  });

  it("never lights two tabs at once", () => {
    for (const pathname of [
      "/",
      "/shop",
      "/products",
      "/products/cap",
      "/customize/cap",
      "/studio",
      "/designs",
      "/account",
      "/cart",
      "/orders",
    ]) {
      expect(activeTabs(pathname).length, pathname).toBeLessThanOrEqual(1);
    }
  });
});
