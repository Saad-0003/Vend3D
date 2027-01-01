import { expect, test } from "@playwright/test";

test("the browser tab uses only Vend3D and the transparent cube", async ({ page, request }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Vend3D");
  await page.goto("/shop");
  await expect(page).toHaveTitle("Vend3D");
  const icon = page.locator('link[rel="icon"]');
  await expect(icon).toHaveAttribute("href", "/favicon.ico?v=vend3d-cube");
  const response = await request.get(await icon.evaluate((link: HTMLLinkElement) => link.href));
  expect(response.ok()).toBe(true);
  expect(response.headers()["content-type"]).toMatch(/^image\/(x-icon|vnd\.microsoft\.icon)/);
  const alpha = await icon.evaluate(async (link: HTMLLinkElement) => {
    const image = new Image();
    image.src = link.href;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 32;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, 0, 0, 32, 32);
    const opacity = (x: number, y: number) => ctx.getImageData(x, y, 1, 1).data[3];
    return [opacity(0, 0), opacity(31, 0), opacity(0, 31), opacity(31, 31), opacity(16, 16)];
  });
  expect(alpha.slice(0, 4)).toEqual([0, 0, 0, 0]);
  expect(alpha[4]).toBeGreaterThan(240);
});

test("the footer stays compact and keyboard accessible on phones and tablets", async ({ page }) => {
  await page.goto("/contact");
  const footer = page.getByRole("contentinfo");
  await page.evaluate(() => document.fonts.ready);
  await page.setViewportSize({ width: 1366, height: 768 });
  const desktop = await footer.evaluate(el => el.offsetHeight);
  for (const width of [320, 390, 640, 768, 1023]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await footer.evaluate(el => el.offsetHeight)).toBeLessThanOrEqual(desktop + 8);
    expect(await footer.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    if (width < 640) {
      for (const label of ["Platform", "Support", "Policies"]) {
        const group = footer.getByRole("navigation", { name: label });
        const trigger = group.locator("summary");
        await trigger.press("Enter");
        await expect(group.getByRole("link")).toHaveCount(4);
        await trigger.press("Enter");
        await expect(group.getByRole("link")).toHaveCount(0);
      }
    } else {
      await expect(footer.getByRole("link")).toHaveCount(13);
    }
  }
});

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [768, 1024],
  [1366, 768],
] as const) {
  test(`catalog controls and product grid at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/shop?category=Apparel&q=tee&sort=price-desc");
    const grid = page.getByRole("list", { name: "Archive" });
    await expect(grid).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.getByRole("button", { name: "Clear all" }).click();
    await expect(page).toHaveURL(/\/shop\?sort=price-desc$/);
    const items = grid.locator(":scope > li");
    await expect(items).toHaveCount(4);
    const photos = items.locator(".product-photo");
    await expect(photos.locator("svg")).toHaveCount(0);
    const labels = photos.getByText("Customize", { exact: true });
    await expect(labels).toHaveCount(4);
    for (const label of await labels.all()) {
      if (width >= 1024) await expect(label).toBeVisible();
      else await expect(label).toBeHidden();
    }
    const first = await items.first().boundingBox();
    const second = await items.nth(1).boundingBox();
    expect(second!.x).toBeGreaterThanOrEqual(first!.x + first!.width);
    await expect(items.last()).toBeInViewport({ ratio: 0.99 });
    const overflows = await page
      .locator("header a, button, [role=tab]")
      .evaluateAll((nodes) =>
        nodes
          .filter((node) => node.clientWidth > 2 && node.scrollWidth > node.clientWidth + 2)
          .map((node) => node.getAttribute("aria-label") ?? node.textContent),
      );
    expect(overflows).toEqual([]);
    const filters = page.getByRole("button", { name: "Filters", exact: true });
    await filters.click();
    await expect(page.getByRole("button", { name: /Filter by/ }).first()).toBeInViewport();
    await page.keyboard.press("Escape");
    await expect(filters).toBeFocused();
    const searchButton = page.getByRole("button", { name: "Search products" });
    await expect(searchButton).not.toHaveText(/Ctrl|⌘/i);
    await searchButton.click();
    const search = page.getByRole("combobox", { name: "Search products" });
    await search.fill("mug");
    await expect(page.getByRole("option", { name: /Luna/ })).toBeInViewport();
    await page.keyboard.press("Escape");
    await expect(search).toBeHidden();
    await page.keyboard.press("Control+k");
    await expect(search).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(searchButton).toBeFocused();
    if (width < 1024) {
      const navigation = page.getByRole("button", { name: "Open navigation" });
      await navigation.press("Enter");
      await expect(page.getByRole("menuitem", { name: "Studio" })).toBeInViewport();
      await page.keyboard.press("Escape");
      await expect(navigation).toBeFocused();
      const category = page.getByRole("combobox", { name: "Product category" });
      await category.click();
      await page.getByRole("option", { name: "Drinkware" }).click();
      await expect(page).toHaveURL(/category=Drinkware/);
      await expect(items).toHaveCount(2);
      await expect(category).toBeFocused();
      await category.press("Enter");
      await expect(page.getByRole("option", { name: "Apparel" })).toBeInViewport();
      await page.keyboard.press("Escape");
      await expect(category).toBeFocused();
    } else {
      await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
    }
  });
}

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
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(1);
    await testInfo.attach("support", {
      body: await main.screenshot({ animations: "disabled" }),
      contentType: "image/png",
    });
  });
}
