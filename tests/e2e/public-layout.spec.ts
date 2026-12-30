import { expect, test } from "@playwright/test";

for (const width of [320, 375, 768, 1440]) {
  test(`support layout stays stable at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: width < 500 ? 667 : 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/contact");
    const main = page.getByRole("main");
    await expect(main).toHaveCount(1);
    await expect(main.getByRole("heading", { level: 1 })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const link = main.getByRole("link", { name: "Start designing" });
    await link.focus();
    await expect(link).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    await testInfo.attach("support", {
      body: await main.screenshot({ animations: "disabled" }),
      contentType: "image/png",
    });
  });
}
