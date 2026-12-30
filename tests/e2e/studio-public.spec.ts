import { expect, test } from "@playwright/test";

for (const [width, height] of [[320, 568], [812, 375], [768, 1024], [1440, 900]] as const) {
  test(`studio controls without WebGL at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
        value(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
          return type.startsWith("webgl") ? null : Reflect.apply(original, this, [type, ...args]);
        },
      });
    });
    await page.goto("/products/structured-6-panel-cap");
    await expect(page.getByText(/3D preview needs WebGL/)).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const purchase = page.locator("#studio-purchase");
    const add = purchase.getByRole("button", { name: "Add to cart" });
    if (height <= 520) await add.scrollIntoViewIfNeeded();
    await expect(add).toBeInViewport({ ratio: 0.99 });
    await expect(purchase.getByRole("button", { name: "Save design" })).toBeInViewport({ ratio: 0.99 });
    const increase = purchase.getByRole("button", { name: "Increase quantity" });
    await increase.focus();
    await page.keyboard.press("Enter");
    await expect(purchase).toContainText("$72.00");
    await expect(increase).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth))
      .toBeLessThanOrEqual(1);
  });
}
