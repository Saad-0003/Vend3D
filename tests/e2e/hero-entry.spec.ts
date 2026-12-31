import { expect, test } from "@playwright/test";

test("the hero keeps the collection below the first viewport", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of [[375, 667], [768, 1024], [1264, 639], [1440, 900], [1920, 1200]] as const) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(() => page.locator("#shop").evaluate(el => el.getBoundingClientRect().top))
      .toBeGreaterThanOrEqual(height - 1);
    await expect(page.getByRole("button", { name: "Change shirt color" })).toBeInViewport({ ratio: 0.99 });
  }
});

test("the four shop cards load their matching product renders", async ({ page }) => {
  await page.goto("/shop");
  for (const slug of ["heavyweight-boxy-tee", "luna-glazed-mug", "structured-6-panel-cap", "insulated-steel-bottle"]) {
    const image = page.locator(`a[href="/products/${slug}"] .product-photo img`);
    await image.scrollIntoViewIfNeeded();
    await expect.poll(async () => decodeURIComponent(await image.getAttribute("src") ?? ""))
      .toContain(`/products/${slug}.png?v=2`);
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  }
});

test("a guest can carry a hero color into the studio and change it", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.name));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const shirt = page.getByRole("button", { name: "Change shirt color" });
  await expect(page.getByTestId("shirt-loader")).toHaveClass(/opacity-0/, { timeout: 25000 });
  expect(errors).toEqual([]);
  const rect = await shirt.boundingBox();
  if (!rect) throw new Error("Shirt preview is missing");
  const x = rect.x + rect.width / 2;
  const y = rect.y + rect.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 64, y, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByRole("link", { name: "Start designing" })).toHaveAttribute(
    "href",
    /color=signal/,
  );
  await shirt.click();
  await expect(page.getByRole("link", { name: "Start designing" })).toHaveAttribute(
    "href",
    /color=ivory/,
  );
  await page.getByRole("link", { name: "Start designing", exact: true }).click();
  await expect(page).toHaveURL(/heavyweight-boxy-tee\?color=ivory/);
  const colors = page.locator('[data-section="colour"]');
  await expect(colors.getByRole("button", { name: /Ivory/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const onyx = colors.getByRole("button", { name: /Onyx/ });
  await onyx.click();
  await expect(onyx).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-auth-modal]")).toHaveCount(0);
});

test("a static hero keeps product and color choices when WebGL is unavailable", async ({
  page,
}) => {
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
  await expect(page.getByTestId("shirt-loader")).toHaveClass(/opacity-0/, { timeout: 25000 });
  const shirt = page.getByRole("button", { name: "Change shirt color" });
  await shirt.press("Enter");
  await shirt.press("Space");
  await expect(page.getByText("SAVED", { exact: true })).toBeVisible();
  await expect(page.locator("body")).not.toContainText(/\bdemo\b|Poly by Google/i);
  await expect(shirt.locator("img")).toHaveAttribute("src", /shirt-onyx/);
  await expect(page.getByRole("link", { name: "Start designing", exact: true })).toHaveAttribute(
    "href",
    /color=onyx/,
  );
  await expect(
    page.getByRole("link", { name: "Browse all products", exact: true }).first(),
  ).toHaveAttribute("href", "/shop");
});

test("the brush stays inside the artboard at the end of the scroll", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 640 });
  await page.goto("/");
  const section = page
    .getByRole("heading", { name: "From 3D viewport to your studio." })
    .locator("xpath=ancestor::section[1]");
  await expect(page.getByTestId("shirt-loader")).toHaveClass(/opacity-0/, { timeout: 25000 });
  await section.evaluate((element) =>
    element.scrollIntoView({ block: "end", behavior: "instant" }),
  );
  await expect(section.getByText("SAVED", { exact: true })).toHaveCSS("opacity", "1");
  const brush = section.locator("[data-brush]");
  await expect(brush).toBeVisible();
  const inside = await brush.evaluate((element) => {
    const board = element.closest("svg")!.getBoundingClientRect();
    const tool = element.getBoundingClientRect();
    return (
      tool.left > board.left &&
      tool.right < board.right &&
      tool.top > board.top &&
      tool.bottom < board.bottom
    );
  });
  expect(inside).toBe(true);
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`short laptops keep the three steps beside the painting with ${reducedMotion} motion`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1264, height: 639 });
    await page.emulateMedia({ reducedMotion });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    const section = page.getByText("Three simple steps").locator("xpath=ancestor::section[1]");
    const labels = page.locator("#shop .product-photo").getByText("Customize", { exact: true });
    await expect(labels).toHaveCount(4);
    for (const label of await labels.all()) {
      await expect(label).toBeVisible();
      expect(
        await label.evaluate((node) => {
          const image = node.closest(".product-photo")!.getBoundingClientRect();
          const button = node.parentElement!.getBoundingClientRect();
          return (
            Math.abs(image.right - button.right - 8) < 1 &&
            Math.abs(image.bottom - button.bottom - 8) < 1
          );
        }),
      ).toBe(true);
    }
    await section.evaluate((element) =>
      element.scrollIntoView({ block: "end", behavior: "instant" }),
    );
    await expect(section.getByText("SAVED", { exact: true })).toHaveCSS("opacity", "1");
    const cards = section.getByRole("listitem");
    await expect(cards).toHaveCount(3);
    for (const card of await cards.all()) await expect(card).toBeInViewport({ ratio: 0.99 });
    const fits = await section.evaluate((element) => {
      const board = element.querySelector("[data-brush]")!.closest("svg")!.getBoundingClientRect();
      const [pick, shape, own] = Array.from(element.querySelectorAll("li"), (li) =>
        li.getBoundingClientRect(),
      );
      return (
        pick!.right < board.left &&
        own!.right < board.left &&
        shape!.left > board.right &&
        pick!.bottom < own!.top
      );
    });
    expect(fits).toBe(true);
  });
}
