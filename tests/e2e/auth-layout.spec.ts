import { expect, test } from "@playwright/test";

/**
 * The auth screens are sized to one viewport below the floating header. These
 * are the sizes the brief calls out, and they are the tight ones: a form that
 * merely "looks fine" at 900px tall can still push the footer-less page into a
 * scroll at 640px. Every check is a locator/geometry assertion, not a wait.
 */
const SLOW = { timeout: 30_000 };

const DESKTOP = [
  { width: 1280, height: 640 },
  { width: 1366, height: 768 },
  { width: 1536, height: 730 },
  { width: 1920, height: 1080 },
];

for (const viewport of DESKTOP) {
  test(`login and signup fit ${viewport.width}x${viewport.height} with no page scroll`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();

    for (const route of ["/login", "/signup"]) {
      await page.goto(route);
      const card = page.getByTestId("auth-card");
      const stage = page.getByTestId("auth-stage");
      await expect(card).toBeVisible(SLOW);
      await expect(stage).toBeVisible(SLOW);

      const cardBox = await card.boundingBox();
      const stageBox = await stage.boundingBox();
      const headerBox = await page.getByRole("banner").boundingBox();
      expect(cardBox).not.toBeNull();
      expect(stageBox).not.toBeNull();
      expect(headerBox).not.toBeNull();
      if (!cardBox || !stageBox || !headerBox) continue;

      // The floating navbar is accounted for, and both columns finish on screen.
      expect(stageBox.y).toBeGreaterThanOrEqual(headerBox.y + headerBox.height - 1);
      expect(cardBox.y).toBeGreaterThanOrEqual(headerBox.y + headerBox.height - 1);
      expect(cardBox.y + cardBox.height).toBeLessThanOrEqual(viewport.height + 0.5);
      expect(stageBox.y + stageBox.height).toBeLessThanOrEqual(viewport.height + 0.5);

      const metrics = await page.evaluate(() => ({
        document: document.documentElement.scrollHeight,
        body: document.body.scrollHeight,
        viewport: window.innerHeight,
        scrollY: window.scrollY,
      }));
      expect(metrics.document, `${route} document height`).toBeLessThanOrEqual(metrics.viewport + 1);
      expect(metrics.body, `${route} body height`).toBeLessThanOrEqual(metrics.viewport + 1);
      expect(metrics.scrollY).toBe(0);

      // Every input and button in the card stays a comfortable target.
      const heights = await card
        .locator("input, button")
        .evaluateAll((nodes) =>
          nodes.map((node) => node.getBoundingClientRect().height).filter((height) => height > 0),
        );
      expect(heights.length).toBeGreaterThan(0);
      expect(Math.min(...heights)).toBeGreaterThanOrEqual(43.5);

      // Sign-in has one field per row: the email must match the password width,
      // not sit in a half-width pair column.
      if (route === "/login") {
        const emailBox = await card.getByLabel("Email", { exact: true }).boundingBox();
        const passwordBox = await card.getByLabel("Password", { exact: true }).boundingBox();
        expect(emailBox).not.toBeNull();
        expect(passwordBox).not.toBeNull();
        if (emailBox && passwordBox) {
          expect(Math.abs(emailBox.width - passwordBox.width)).toBeLessThanOrEqual(1);
          expect(Math.abs(emailBox.x - passwordBox.x)).toBeLessThanOrEqual(1);
        }
      }
    }

    await context.close();
  });
}

test("below 900px the layout stacks, hides the stage and keeps the form first", async ({
  browser,
}) => {
  const context = await browser.newContext({ viewport: { width: 768, height: 900 } });
  const page = await context.newPage();

  for (const route of ["/login", "/signup"]) {
    await page.goto(route);
    await expect(page.getByTestId("auth-card")).toBeVisible(SLOW);
    await expect(page.getByTestId("auth-stage")).toBeHidden();

    const card = await page.getByTestId("auth-card").boundingBox();
    expect(card).not.toBeNull();
    if (card) {
      // The form is the first thing on the screen once the stage is gone.
      expect(card.y).toBeLessThan(300);
      expect(card.x).toBeGreaterThanOrEqual(0);
      expect(card.x + card.width).toBeLessThanOrEqual(768);
    }
  }

  await context.close();
});
