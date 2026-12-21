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
