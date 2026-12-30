import { expect, test } from "@playwright/test";
import { seedAuth } from "./seed-cart";

test("the header opens full-page auth with native placeholders and accessible names", async ({ page }) => {
  await page.goto("/shop");
  await page.getByRole("banner").getByRole("link", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/login$/);
  const card = page.getByTestId("auth-card");
  for (const mode of ["Sign in", "Create account"]) {
    await expect(card.getByRole("button", { name: mode, exact: true })).toBeEnabled();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const names = mode === "Sign in" ? ["Email", "Password"] : ["Full name", "Email", "Password", "Confirm password"];
    for (const name of names) {
      const field = card.getByLabel(name, { exact: true });
      await expect(field).toHaveAttribute("placeholder", name);
      await expect(field).toHaveAccessibleName(name);
      await field.fill("a");
      await expect(field).toHaveValue("a");
      await expect(card.locator("input:placeholder-shown")).toHaveCount(names.length - 1);
      await field.clear();
      await expect(card.locator("input:placeholder-shown")).toHaveCount(names.length);
    }
    if (mode === "Sign in") await card.getByRole("link", { name: "Create one" }).click();
  }
});

test("a protected Studio action keeps the shopper in place", async ({ page }) => {
  await page.goto("/products/structured-6-panel-cap");
  await page.locator("#studio-purchase").getByRole("button", { name: "Add to cart" }).click();
  const dialog = page.getByRole("dialog", { name: "Sign in to continue" });
  await expect(dialog.getByPlaceholder("Email")).toBeVisible();
  await expect(dialog).not.toContainText(/Demo checkout|Full page/i);
  await dialog.getByRole("tab", { name: "Create account" }).click();
  await expect(dialog.getByPlaceholder("Full name")).toBeVisible();
  await expect(dialog).not.toContainText(/Demo checkout|Full page/i);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/products\/structured-6-panel-cap$/);
});

test("the empty cart offers a direct route to the shop without product photos", async ({ page }) => {
  await page.setViewportSize({ width: 812, height: 375 });
  await page.goto("/contact");
  await page.getByRole("banner").getByRole("link", { name: "Cart", exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "Your cart" });
  await expect(drawer.getByRole("heading", { name: "Your cart is empty." })).toBeVisible();
  await expect(drawer.locator("img")).toHaveCount(0);
  const browse = drawer.getByRole("link", { name: "Browse the shop" });
  await expect(browse).toBeInViewport({ ratio: 0.99 });
  await browse.click();
  await expect(drawer).toBeHidden();
  await expect(page).toHaveURL(/\/shop$/);
});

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
