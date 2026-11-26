import { expect, test } from "@playwright/test";

const SLOW = { timeout: 30_000 };
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8AAAwAB/wFjxrAAAAAASUVORK5CYII=",
  "base64",
);

async function signUpInModal(page: import("@playwright/test").Page, tag: string) {
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible(SLOW);
  await dialog.getByRole("tab", { name: "Create account" }).click();
  await dialog.getByLabel("Full name").fill("Demo Shopper");
  await dialog.getByLabel("Email").fill(`gate-${tag}@example.com`);
  await dialog.getByLabel("Password", { exact: true }).fill("supersecret1");
  await dialog.getByLabel("Confirm password").fill("supersecret1");
  await dialog.getByRole("button", { name: "Create account" }).click();
  await expect(dialog).toBeHidden(SLOW);
}

test.describe("auth gate", () => {
  test.setTimeout(120_000);
  test("studio upload opens the modal and resumes with the chosen file", async ({ page }) => {
    await page.goto("/products/heavyweight-boxy-tee");
    await expect(page.locator("input[type=file]").first()).toBeAttached(SLOW);
    await page.locator("input[type=file]").first().setInputFiles({
      name: "gate-logo.png",
      mimeType: "image/png",
      buffer: PNG,
    });
    await signUpInModal(page, "upload");
    // Decal controls replaced the dropzone: the file was applied, not lost.
    await expect(page.getByText("Avoid seams")).toBeVisible(SLOW);
  });

  test("add to cart opens the modal and adds exactly one line after sign-in", async ({ page }) => {
    await page.goto("/products/luna-glazed-mug");
    await page.getByRole("button", { name: /Add to cart/i }).first().click();
    await signUpInModal(page, "cart");
    await expect(page.getByText("Added to cart")).toBeVisible(SLOW);
    const lines = await page.evaluate(() => {
      const raw = localStorage.getItem("vend3d-cart");
      return raw ? JSON.parse(raw).state.lines : [];
    });
    expect(lines).toHaveLength(1);
    expect(lines[0].slug).toBe("luna-glazed-mug");
  });

  test("direct checkout: dismiss returns to cart, sign-in continues in place", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
      const config = {
        version: 1,
        slug: "heavyweight-boxy-tee",
        parts: {},
        extras: {},
        engrave: { enabled: false, text: "", font: "", color: "#f2f0eb", depthMm: 0.12, sizePct: 70 },
        decal: null,
      };
      localStorage.setItem(
        "vend3d-cart",
        JSON.stringify({
          state: {
            lines: [
              {
                id: "gate-line",
                slug: "heavyweight-boxy-tee",
                name: "Heavyweight Boxy Tee",
                configuration: config,
                thumbnail: "",
                qty: 1,
                unitCents: 4800,
              },
            ],
          },
          version: 0,
        }),
      );
    });

    await page.goto("/checkout");
    await expect(page.getByRole("dialog")).toBeVisible(SLOW);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden(SLOW);
    await expect(page).toHaveURL(/\/cart$/);
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem("vend3d-cart") ?? "{}").state?.lines?.length);
    expect(kept).toBe(1);

    await page.goto("/checkout");
    await signUpInModal(page, "checkout");
    await expect(page).toHaveURL(/\/checkout$/);
    await expect(page.getByText(/Demo payment/i).first()).toBeVisible(SLOW);
  });
});
