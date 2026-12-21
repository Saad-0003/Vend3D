import { expect, test } from "@playwright/test";

import { seedCart } from "./seed-cart";

const SLOW = { timeout: 20_000 };

const LEGAL = [
  { path: "/privacy", heading: "What the demo stores." },
  { path: "/terms", heading: "Using the demo storefront." },
  { path: "/shipping-returns", heading: "Delivery in demo checkout." },
];

test.describe("legal pages", () => {
  test.slow();

  for (const legal of LEGAL) {
    test(`${legal.path} explains the demo without editorial placeholders`, async ({ page }) => {
      await page.goto(legal.path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(legal.heading, SLOW);
      await expect(page.getByRole("navigation", { name: "On this page" })).toBeVisible();
      await expect(page.getByRole("main")).not.toContainText(/TODO|\[date\]|owner to confirm/);
      await expect(page.getByRole("contentinfo").locator(`a[href="${legal.path}"]`)).toBeVisible();
    });

    test(`${legal.path} closes by linking the other two legal pages and /contact`, async ({ page }) => {
      await page.goto(legal.path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible(SLOW);

      for (const other of LEGAL.filter((entry) => entry.path !== legal.path)) {
        const label =
          other.path === "/privacy"
            ? "Privacy Policy"
            : other.path === "/terms"
              ? "Terms of Service"
              : "Shipping & Returns";
        // `.last()`: the closing line is the final block, and the same label may
        // also appear in a section higher up the page.
        await expect(
          page.getByRole("main").getByRole("link", { name: label }).last(),
        ).toBeVisible();
      }
      await expect(
        page.getByRole("main").getByRole("link", { name: "Help & contact" }).last(),
      ).toBeVisible();
    });
  }

  test("the checkout terms checkbox links the legal pages in a new tab", async ({ page }) => {
    // A cart line is the only way to reach the review step.
    await seedCart(page);
    await page.goto("/checkout");

    await expect(page.getByRole("region", { name: "Checkout" })).toBeVisible(SLOW);
    // Step 1 is the first thing rendered, so walk to review the way a shopper
    // does: the label under test lives in step 3.
    const checkout = page.getByRole("region", { name: "Checkout" });
    await checkout.getByLabel("Email").pressSequentially("ayesha@example.com", { delay: 0 });
    await checkout.getByLabel("Full name").pressSequentially("Ayesha Khan", { delay: 0 });
    await checkout.getByLabel("Phone").pressSequentially("+92 300 1234567", { delay: 0 });
    await checkout.getByLabel("Street address").pressSequentially("House 12, Street 4", { delay: 0 });
    await checkout.getByLabel("City").pressSequentially("Lahore", { delay: 0 });
    await checkout.getByRole("button", { name: "Continue to payment" }).click();
    await checkout.getByLabel("Card number").pressSequentially("4242424242424242", { delay: 0 });
    await checkout.getByLabel("Cardholder name").pressSequentially("Ayesha Khan", { delay: 0 });
    await checkout.getByLabel("Expiry").pressSequentially("1230", { delay: 0 });
    await checkout.getByLabel("CVC").pressSequentially("123", { delay: 0 });
    await checkout.getByRole("button", { name: "Continue to review" }).click();

    await expect(page.getByLabel(/I agree to the/)).toBeVisible(SLOW);

    const link = checkout.getByRole("link", { name: "Terms of Service" });
    await expect(link).toHaveAttribute("href", "/terms");
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(checkout.getByRole("link", { name: "Shipping & Returns" })).toHaveAttribute(
      "href",
      "/shipping-returns",
    );
  });

  test("the sign-up form links the terms and the privacy policy", async ({ page }) => {
    await page.goto("/signup");
    await expect(page.getByLabel("Full name")).toBeVisible(SLOW);

    const line = page.getByText("By creating an account you agree to the");
    await expect(line).toBeVisible();
    await expect(page.getByRole("main").getByRole("link", { name: "Terms of Service" })).toHaveAttribute(
      "href",
      "/terms",
    );
    await expect(
      page.getByRole("main").getByRole("link", { name: "Privacy Policy" }),
    ).toHaveAttribute("href", "/privacy");
  });
});
