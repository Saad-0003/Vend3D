import { expect, test } from "@playwright/test";
import { seedAuth } from "./seed-cart";

test("a legacy browser session cannot authorize checkout", async ({ page }) => {
  await seedAuth(page);
  await page.goto("/checkout");
  await expect(page).toHaveURL(/\/login\?next=%2Fcheckout$/);
  await expect(page.getByRole("region", { name: "Checkout" })).toHaveCount(0);
});

for (const path of ["/cart", "/checkout", "/designs", "/orders", "/admin"]) {
  test(`a guest opening ${path} keeps a return path through sign-in`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(
      (url) => url.pathname === "/login" && url.searchParams.get("next") === path,
    );
    await expect(page.getByRole("main").getByLabel("Email", { exact: true })).toBeVisible();
  });
}

test("recovery preview accepts Enter and leaves the address out of the URL", async ({ page }) => {
  await page.goto("/forgot-password");
  await expect(page.getByRole("button", { name: "Preview reset" })).toBeEnabled();
  const email = page.getByLabel("Email", { exact: true });
  await email.fill("sample@example.com");
  await email.press("Enter");
  await expect(page).toHaveURL(/check-email\?preview=reset$/);
  await expect(page.getByTestId("check-email-copy")).toContainText("They do not send email");
});
