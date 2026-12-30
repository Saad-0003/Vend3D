import { expect, test } from "@playwright/test";

test("a guest can carry a hero color into the studio and change it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "Ivory", exact: true }).click();
  await page.getByRole("link", { name: "Start designing", exact: true }).click();
  await expect(page).toHaveURL(/heavyweight-boxy-tee\?color=ivory/);
  const colors = page.locator('[data-section="colour"]');
  await expect(colors.getByRole("button", { name: /Ivory/ })).toHaveAttribute("aria-pressed", "true");
  const onyx = colors.getByRole("button", { name: /Onyx/ });
  await onyx.click();
  await expect(onyx).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-auth-modal]")).toHaveCount(0);
});

test("a static hero keeps product and color choices when WebGL is unavailable", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
        return type.startsWith("webgl") ? null : Reflect.apply(original, this, [type, ...args]);
      },
    });
  });
  await page.goto("/");
  await expect(page.getByText(/Static photo/)).toBeVisible({ timeout: 25000 });
  await page.getByRole("button", { name: "Onyx", exact: true }).click();
  await expect(page.getByRole("link", { name: "Start designing", exact: true })).toHaveAttribute("href", /color=onyx/);
  await expect(page.getByRole("link", { name: "Browse all products", exact: true }).first()).toHaveAttribute("href", "/shop");
});
