import { expect, test } from "@playwright/test";

import { seedAuth } from "./seed-cart";

const SLOW = { timeout: 45_000 };
test.use({ reducedMotion: "reduce" });
test.setTimeout(180_000);

async function signUpInModal(page: import("@playwright/test").Page) {
  const auth = page.locator("[data-auth-modal]");
  await expect(auth).toBeVisible(SLOW);
  await auth.getByRole("tab", { name: "Create account" }).click();
  await auth.getByLabel("Full name").fill("Design Shopper");
  await auth.getByLabel("Email").fill("editor@example.com");
  await auth.getByLabel("Password", { exact: true }).fill("supersecret1");
  await auth.getByLabel("Confirm password").fill("supersecret1");
  await auth.getByRole("button", { name: "Create account" }).click();
  await expect(auth).toBeHidden(SLOW);
}

test("Create design sits beside Upload SVG, is auth-gated, and applies through the decal pipeline", async ({ page }) => {
  await page.goto("/products/heavyweight-boxy-tee");
  await page.getByRole("button", { name: "Artwork", exact: true }).click();
  const section = page.getByRole("region", { name: /Artwork/i }).or(page.locator("#decal"));
  await expect(section.getByRole("button", { name: "Upload SVG" })).toBeVisible(SLOW);
  await expect(section.getByRole("button", { name: "Create design" })).toBeVisible(SLOW);

  await section.getByRole("button", { name: "Create design" }).click();
  await signUpInModal(page);
  const editor = page.locator("[data-slot=dialog-content]").filter({ has: page.getByRole("group", { name: "Artwork canvas" }) });
  await expect(editor).toBeVisible(SLOW);

  // Add text on the printable area, then apply it. (A click is enough — no
  // drag — so this check stays stable across viewport sizes.)
  await editor.getByRole("button", { name: "Text" }).click();
  const canvas = editor.locator("canvas").first();
  const box = await canvas.boundingBox();
  if (!box) throw new Error("Editor canvas has no bounding box");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(editor.getByLabel("Object name")).toHaveValue("Text", SLOW);

  await editor.getByRole("button", { name: "Apply to product" }).click();
  await expect(page.getByText("Avoid seams")).toBeVisible(SLOW);
  await page.keyboard.press("Escape");
  await expect(editor).toBeHidden(SLOW);

  await page.getByRole("button", { name: /Add to cart/i }).first().click();
  const lines = await page.evaluate(() => {
    const raw = localStorage.getItem("vend3d-cart");
    return raw ? JSON.parse(raw).state.lines : [];
  });
  expect(lines).toHaveLength(1);
  expect(lines[0].configuration.decal?.name).toMatch(/\.svg$/);
  expect(lines[0].thumbnail).toMatch(/^data:image\/png/);
});

test("existing upload, cart and checkout still work (regression)", async ({ page }) => {
  await seedAuth(page);
  await page.goto("/products/luna-glazed-mug");
  await page.locator("input[type=file]").first().setInputFiles({
    name: "regression.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#c6f135"/></svg>'),
  });
  await expect(page.getByText("Avoid seams")).toBeVisible(SLOW);
  await page.getByRole("button", { name: /Add to cart/i }).first().click();
  await expect(page.getByText("Added to cart")).toBeVisible(SLOW);
  await page.getByRole("link", { name: /^Cart,/ }).click();
  await page.getByRole("link", { name: "View cart" }).click();
  await expect(page).toHaveURL(/\/cart/, SLOW);
  await expect(page.getByRole("region", { name: /cart/i })).toBeVisible(SLOW);
  await expect(page.getByRole("link", { name: /Checkout/i }).first()).toBeVisible(SLOW);
});
