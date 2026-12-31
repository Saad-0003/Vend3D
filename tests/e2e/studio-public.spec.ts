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
    const header = page.getByRole("navigation", { name: "Studio navigation" });
    const title = header.getByRole("heading", { level: 1 });
    await expect(title).toHaveText("Structured 6-Panel Cap");
    await expect(header).not.toContainText(/Vend3D|Studio/);
    await expect(header.getByRole("link", { name: "Back to shop" })).toHaveAttribute("href", "/shop");
    expect(await title.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    const purchase = page.locator("#studio-purchase");
    const add = purchase.getByRole("button", { name: "Add to cart" });

    await expect(purchase).not.toBeInViewport();
    await page.getByRole("link", { name: "Save & order" }).click();
    await expect(purchase.getByRole("link", { name: "View cart" })).toHaveAttribute("href", "/cart");
    await expect(add).toBeInViewport({ ratio: 0.99 });
    await expect(purchase.getByRole("button", { name: "Save design" })).toBeInViewport({ ratio: 0.99 });
    const increase = purchase.getByRole("button", { name: "Increase quantity" });
    await increase.focus();
    await page.keyboard.press("Enter");
    await expect(purchase).toContainText("$72.00");
    await expect(increase).toBeFocused();
    await purchase.getByRole("button", { name: "Save design" }).click();
    await expect(page.getByLabel("Design name")).toBeInViewport();
    await page.keyboard.press("Escape");
    await purchase.getByRole("link", { name: "Back to editing" }).click();
    await expect(purchase).not.toBeInViewport();
    const color = page.getByRole("group", { name: "Editing tools" }).getByRole("button", { name: "Color" });
    if (await color.getAttribute("aria-expanded") !== "true") await color.click();
    await expect(page.getByRole("button", { name: "Done", exact: true })).toBeInViewport();
    const warning = page.getByText(/3D preview needs WebGL/);
    await expect(warning).toBeInViewport({ ratio: 0.99 });
    await expect(page.getByRole("group", { name: "Viewer controls" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Reset", exact: true })).toBeVisible();
    if (width === 320) {
      const before = await page.getByRole("complementary", { name: "Color" }).boundingBox();
      await page.getByRole("button", { name: "Expand", exact: true }).click();
      await expect.poll(async () => {
        const after = await page.getByRole("complementary", { name: "Color" }).boundingBox();
        return after?.height;
      }).toBeGreaterThan(before!.height);
      await expect(warning).toBeInViewport({ ratio: 0.99 });
      await page.getByRole("button", { name: "Shrink", exact: true }).click();
    }
    await page.keyboard.press("Escape");
    await expect(color).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth))
      .toBeLessThanOrEqual(1);
  });
}

export const workspaceSizes = [
  [320, 568], [360, 740], [375, 667], [390, 844], [430, 932],
  [667, 375], [812, 375], [932, 430], [768, 1024], [1024, 768],
  [1280, 720], [1366, 768], [1440, 900], [1920, 1080], [2560, 1440],
] as const;

test("measure the studio viewport and purchase reach across rotations", async ({ page }, testInfo) => {
  // Software WebGL redraws the full canvas at all 15 sizes, including 2560 × 1440.
  test.setTimeout(360_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/products/structured-6-panel-cap");
  const stage = page.locator('section[aria-label$=" stage"]');
  const preview = stage.locator("canvas").first().or(stage.getByText(/3D preview needs WebGL/));
  await expect(preview).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
  const measurements = [];
  for (const [width, height] of workspaceSizes) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.evaluate(() => new Promise<void>((done) =>
      requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    const bounds = await stage.boundingBox();
    const viewport = await preview.boundingBox();
    await expect.poll(() => stage.evaluate((element) => {
      const toolbar = element.querySelector("#camera-tools")?.getBoundingClientRect();
      const canvas = element.querySelector("canvas")?.getBoundingClientRect();
      return toolbar?.height && canvas ? canvas.bottom - toolbar.top : 0;
    })).toBeLessThanOrEqual(1);
    const add = page.locator("#studio-purchase").getByRole("button", { name: "Add to cart" });
    expect(bounds?.width).toBeGreaterThan(200);
    expect(viewport?.height).toBeGreaterThan(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth))
      .toBeLessThanOrEqual(1);
    measurements.push({ width, height, bounds, viewport, purchase: await add.boundingBox() });
    expect(bounds!.height / height).toBeGreaterThanOrEqual(0.60);
    expect(bounds!.width / width).toBeGreaterThanOrEqual(0.62);
    await expect(add).not.toBeInViewport();
    await expect(page.getByRole("link", { name: "Save & order" })).toBeInViewport({ ratio: 0.99 });
    if (width === 1280) {
      // Scrolling over the live model must reach the purchase section.
      await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y + bounds!.height / 2);
      await page.mouse.wheel(0, height);
    } else {
      await page.evaluate(() => window.scrollBy(0, window.innerHeight));
    }
    await expect(add).toBeInViewport({ ratio: 0.99 });
  }
  await testInfo.attach("studio-layout", {
    body: JSON.stringify(measurements), contentType: "application/json",
  });
});
