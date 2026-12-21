import { expect, test } from "@playwright/test";

import { seedCart } from "./seed-cart";

const SLOW = { timeout: 30_000 };
test.use({ reducedMotion: "reduce" });
test.setTimeout(120_000);

for (const width of [1440, 375]) {
  test(`checkout steps open at the top and focus the heading (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await seedCart(page);
    await page.goto("/cart");
    await page.getByRole("link", { name: "Checkout" }).last().click();

    const checkout = page.getByRole("region", { name: "Checkout" });
    await expect(checkout.getByRole("button", { name: "Continue to payment" })).toBeVisible(SLOW);

    async function expectTop() {
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
      const focused = await page.evaluate(() => ({
        tag: document.activeElement?.tagName,
        inStep: !!document.activeElement?.closest("[data-step]"),
      }));
      expect(["H1", "H2", "H3"]).toContain(focused.tag);
      expect(focused.inStep).toBe(true);
    }

    await expectTop();
    await checkout.getByLabel("Email").fill("ayesha@example.com");
    await checkout.getByLabel("Full name").fill("Ayesha Khan");
    await checkout.getByLabel("Phone").fill("+92 300 1234567");
    await checkout.getByLabel("Street address").fill("House 12, Street 4, Gulberg");
    await checkout.getByLabel("City").fill("Lahore");
    await checkout.getByLabel("Province").click();
    await page.getByRole("option", { name: "Punjab" }).click();
    await checkout.getByRole("radio", { name: /Standard/ }).check();
    await checkout.getByRole("button", { name: "Continue to payment" }).click();
    await expect(checkout.getByRole("button", { name: "Continue to review" })).toBeVisible(SLOW);
    await expectTop();

    await checkout.getByLabel("Card number").fill("4242424242424242");
    await checkout.getByLabel("Cardholder name").fill("Ayesha Khan");
    await checkout.getByLabel("Expiry").fill("1230");
    await checkout.getByLabel("CVC").fill("123");
    await checkout.getByRole("button", { name: "Continue to review" }).click();
    await expect(checkout.getByRole("button", { name: "Place order" })).toBeVisible(SLOW);
    await expectTop();

    await checkout.getByRole("button", { name: "Back" }).click();
    await expect(checkout.getByRole("button", { name: "Continue to review" })).toBeVisible(SLOW);
    await expectTop();

    // The payment form resets on submit, so refill before the second attempt.
    await checkout.getByLabel("Card number").fill("4242424242424242");
    await checkout.getByLabel("Cardholder name").fill("Ayesha Khan");
    await checkout.getByLabel("Expiry").fill("1230");
    await checkout.getByLabel("CVC").fill("123");
    await checkout.getByRole("button", { name: "Continue to review" }).click();
    await expect(checkout.getByRole("button", { name: "Place order" })).toBeVisible(SLOW);
    await checkout.getByRole("checkbox").check();
    await checkout.getByRole("button", { name: "Place order" }).click();
    await expect(page).toHaveURL(/\/order\/ord-/, SLOW);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });
}
