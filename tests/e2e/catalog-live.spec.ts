import { expect, test } from "@playwright/test";

/**
 * D-107: the shop must react to catalog writes in the same tab. The record is
 * written straight into the seam and announced with the same event the admin
 * service dispatches — no navigation, no reload, no second tab.
 */
const RECORD = {
  id: "live-test-blank",
  slug: "live-test-blank",
  name: "Live Test Blank",
  description: "Added from the browser-local admin seam",
  category: "Apparel",
  priceCents: 1999,
  status: "active",
  updatedAt: "2026-03-01T00:00:00.000Z",
  parts: [
    {
      id: "body",
      label: "Body",
      color: "#c6f135",
      meshNames: ["body"],
      finishable: false,
      gloss: [0, 100],
    },
  ],
  decalZones: [],
  engraveEnabled: false,
  fallbackImage: "/products/heavyweight-boxy-tee.png",
};

test("adding and archiving a product update /shop without a reload", async ({ page }) => {
  await page.goto("/shop");
  const card = page.getByText("Live Test Blank", { exact: true });
  await expect(card).toHaveCount(0);

  await page.evaluate((record) => {
    localStorage.setItem(
      "vend3d-admin-products",
      JSON.stringify({ state: { records: [record] }, version: 0 }),
    );
    window.dispatchEvent(new Event("vend3d:catalog-changed"));
  }, RECORD);
  await expect(card).toBeVisible();

  await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem("vend3d-admin-products") ?? "{}");
    raw.state.records[0].status = "archived";
    localStorage.setItem("vend3d-admin-products", JSON.stringify(raw));
    window.dispatchEvent(new Event("vend3d:catalog-changed"));
  });
  await expect(card).toHaveCount(0);
  await expect(page).toHaveURL(/\/shop/);
});
