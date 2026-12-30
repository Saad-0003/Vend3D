import { createHash } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const SLOW = { timeout: 30_000 };
test.setTimeout(180_000);

async function sample(page: Page): Promise<string> {
  const canvas = page.locator("canvas").first();
  if ((await canvas.count()) === 0) return "none";
  const png = await canvas.screenshot();
  return createHash("sha1").update(png).digest("hex");
}

async function activeLine(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    const node = document.querySelector('[data-auth-line][data-active="true"]');
    return node?.textContent?.trim() ?? null;
  });
}

/**
 * Bright-pixel bounding box of a canvas screenshot, as fractions of the canvas.
 * Count lit pixels on the green or ivory body and ignore the dark background.
 */
async function objectMargins(page: Page): Promise<{ left: number; top: number; right: number; bottom: number }> {
  const png = await page.locator("canvas").first().screenshot();
  const dataUrl = `data:image/png;base64,${png.toString("base64")}`;
  return page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const surface = document.createElement("canvas");
    surface.width = image.width;
    surface.height = image.height;
    const context = surface.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("2d context unavailable");
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, surface.width, surface.height);

    let minX = surface.width;
    let minY = surface.height;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < surface.height; y += 1) {
      for (let x = 0; x < surface.width; x += 1) {
        const i = (y * surface.width + x) * 4;
        const r = data[i] ?? 0;
        const g = data[i + 1] ?? 0;
        const b = data[i + 2] ?? 0;
        if (g > 100 && r > 70 && g > b + 5) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return { left: 0, top: 0, right: 0, bottom: 0 };
    return {
      left: minX / surface.width,
      top: minY / surface.height,
      right: (surface.width - 1 - maxX) / surface.width,
      bottom: (surface.height - 1 - maxY) / surface.height,
    };
  }, dataUrl);
}

test("the stage morphs through all three lines, animates, and never clips the canvas", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 200)));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text().slice(0, 200));
  });

  await page.goto("/login");
  const canvas = page.locator("canvas").first();
  await expect(canvas).toBeVisible(SLOW);

  // The loop is actually running, not a still frame.
  const first = await sample(page);
  expect(first).not.toBe("none");
  await expect.poll(() => sample(page), { timeout: 10_000 }).not.toBe(first);

  // All three headline lines take their turn (4s each, looping).
  for (const line of ["See it.", "Shape it.", "Own it."]) {
    await expect.poll(() => activeLine(page), { timeout: 14_000 }).toBe(line);
    const margins = await objectMargins(page);
    expect(margins.left, `${line} left margin`).toBeGreaterThan(0.04);
    expect(margins.right, `${line} right margin`).toBeGreaterThan(0.04);
    expect(margins.top, `${line} top margin`).toBeGreaterThan(0.04);
    expect(margins.bottom, `${line} bottom margin`).toBeGreaterThan(0.04);
  }

  // The decorative scene has breathing room and no enclosing card.
  await expect(page.getByTestId("auth-stage")).toHaveCSS("border-top-width", "0px");
  await expect(page.getByTestId("auth-stage")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  const stage = await page.getByTestId("auth-stage").boundingBox();
  const box = await canvas.boundingBox();
  expect(stage).not.toBeNull();
  expect(box).not.toBeNull();
  if (stage && box) {
    expect(box.x).toBeGreaterThanOrEqual(stage.x + 8);
    expect(box.y).toBeGreaterThanOrEqual(stage.y + 8);
    expect(box.x + box.width).toBeLessThanOrEqual(stage.x + stage.width - 8);
    expect(box.y + box.height).toBeLessThanOrEqual(stage.y + stage.height - 8);
  }

  expect(errors, errors.join("\n")).toEqual([]);
});

test("refits the camera when the stage is resized", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/login");
  await expect(page.locator("canvas").first()).toBeVisible(SLOW);

  // The fit is recomputed from the canvas' new aspect, not just the old box.
  await page.setViewportSize({ width: 1024, height: 700 });
  await expect.poll(async () => (await page.locator("canvas").first().boundingBox())?.height).toBeGreaterThan(390);
  await expect
    .poll(async () => {
      const margins = await objectMargins(page);
      return Math.min(margins.left, margins.top, margins.right, margins.bottom);
    }, { timeout: 10_000 })
    .toBeGreaterThan(0.04);

  const stage = await page.getByTestId("auth-stage").boundingBox();
  expect(stage).not.toBeNull();
  if (stage) {
    expect(stage.x + stage.width).toBeLessThanOrEqual(1024.5);
    expect(stage.y + stage.height).toBeLessThanOrEqual(700.5);
  }
});

test("reduced motion settles on the finished bag with every line lit", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.goto("/login");

  await expect(page.locator("canvas").first()).toBeVisible(SLOW);
  await expect
    .poll(() => page.locator('[data-auth-line][data-active="true"]').count(), { timeout: 10_000 })
    .toBe(3);

  const first = await sample(page);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  expect(await sample(page)).toBe(first);

  await context.close();
});

test("blocked WebGL shows the static logo and the form still works", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind: string, ...rest: unknown[]) {
      if (kind === "webgl" || kind === "webgl2" || kind === "experimental-webgl") return null;
      return (original as (...args: unknown[]) => unknown).call(this, kind, ...rest);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto("/signup");

  await expect(page.getByTestId("auth-stage-poster")).toBeVisible(SLOW);
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Create account" })).toBeEnabled(SLOW);
});
