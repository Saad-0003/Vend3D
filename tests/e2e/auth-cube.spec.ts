import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";

const SLOW = { timeout: 30_000 };
test.setTimeout(120_000);

async function sample(page: import("@playwright/test").Page): Promise<string> {
  const canvas = page.locator("canvas").first();
  if ((await canvas.count()) === 0) return "none";
  const png = await canvas.screenshot();
  return createHash("sha1").update(png).digest("hex");
}

test("login stage renders an auto-rotating, draggable cube with no console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 200)));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text().slice(0, 200));
  });

  await page.goto("/login");
  const canvas = page.locator("canvas").first();
  await expect(canvas).toBeVisible(SLOW);
  const first = await sample(page);
  expect(first).not.toBe("none");
  await expect.poll(() => sample(page), { timeout: 10_000 }).not.toBe(first);

  const box = await canvas.boundingBox();
  if (box) {
    const dragged = await sample(page);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 70, box.y + box.height / 2 + 20, { steps: 6 });
    await page.mouse.up();
    await expect.poll(() => sample(page), { timeout: 10_000 }).not.toBe(dragged);
  }
  expect(errors, errors.join("\n")).toEqual([]);
});

test("reduced motion holds the cube still", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.goto("/login");
  await expect(page.locator("canvas").first()).toBeVisible(SLOW);
  const first = await sample(page);
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  expect(await sample(page)).toBe(first);
  await context.close();
});

test("blocked WebGL falls back to the original poster", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind: string, ...rest: unknown[]) {
      if (kind === "webgl" || kind === "webgl2" || kind === "experimental-webgl") return null;
      return (original as (...args: unknown[]) => unknown).call(this, kind, ...rest);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto("/signup");
  await expect(page.getByAltText(/Vend3D product previewed/i)).toBeVisible(SLOW);
  await expect(page.locator("canvas")).toHaveCount(0);
});
