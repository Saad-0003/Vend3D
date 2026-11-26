import { expect, test } from "@playwright/test";

/**
 * Release smoke: every touched screen at the three target widths, with zero
 * horizontal overflow and zero console/page errors. Locator assertions only —
 * no fixed sleeps (AGENTS.md §3).
 */
const ROUTES = [
  "/",
  "/shop",
  "/products/heavyweight-boxy-tee",
  "/products/luna-glazed-mug",
  "/cart",
  "/checkout",
  "/orders",
  "/login",
  "/reviews",
  "/how-it-works",
];

test.use({ reducedMotion: "reduce" });

for (const width of [375, 768, 1440]) {
  test(`responsive ${width}px: no overflow and no console errors`, async ({ browser }) => {
    test.setTimeout(180_000);
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(String(error).slice(0, 200)));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text().slice(0, 200));
    });

    for (const route of ROUTES) {
      await page.goto(route);
      await expect(page.locator("body")).toBeVisible();
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
        .toBe(true);
    }
    expect(errors, errors.join("\n")).toEqual([]);
    await context.close();
  });
}
