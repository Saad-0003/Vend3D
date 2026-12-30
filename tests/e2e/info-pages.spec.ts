import { expect, test } from "@playwright/test";

/**
 * The informational pages (`/how-it-works`, `/materials`, `/cad-specs`,
 * `/production-times`, `/warranty`, `/contact`) and the footer wiring that
 * reaches them.
 *
 * These pages share one template (`components/info/info-page.tsx`), so what is
 * asserted here is the contract every one of them must satisfy: the header, the
 * scroll-spy table of contents, the plain-grid table style, the closing band,
 * and the fact that every footer word actually navigates.
 *
 */

const SLOW = { timeout: 20_000 };

const PAGES = [
  { path: "/how-it-works", heading: /From a blank to your own design\./ },
  { path: "/materials", heading: /Four blanks, chosen because they take decoration well\./ },
  { path: "/cad-specs", heading: /Decoration zones and finishes\./ },
  { path: "/production-times", heading: /What happens after checkout\./ },
  { path: "/warranty", heading: /Check your design before checkout\./ },
  { path: "/contact", heading: /Help with the studio\./ },
];

test.describe("informational pages", () => {
  // Each route is compiled on its first visit by the dev server (D-052).
  test.slow();

  for (const page_ of PAGES) {
    test(`${page_.path} renders the shared template`, async ({ page }) => {
      await page.goto(page_.path);

      await expect(page.getByRole("heading", { level: 1 })).toHaveText(page_.heading, SLOW);
      await expect(page.getByRole("navigation", { name: "On this page" })).toBeVisible(SLOW);

      // Mono eyebrow above the serif H1, and the closing band's primary pill.
      const eyebrow = page.locator(".lux-eyebrow").first();
      await expect(eyebrow).toBeVisible();
      await expect(eyebrow).toHaveCSS("font-family", /mono/i);

      const closing = page.getByRole("link", { name: /Start designing|Contact us/ });
      await expect(closing.first()).toBeVisible();
    });
  }

  test("the table of contents scroll-spies and deep-links", async ({ page }) => {
    await page.goto("/how-it-works");
    const toc = page.getByRole("navigation", { name: "On this page" });

    // First entry is marked current on arrival.
    await expect(toc.getByRole("link").first()).toHaveAttribute("aria-current", "true", SLOW);

    // Clicking an entry moves the section into view and updates the marker.
    const faq = toc.getByRole("link", { name: "Common questions" });
    await faq.click();
    await expect(faq).toHaveAttribute("aria-current", "true");
    expect(page.url()).toContain("#faq");

    const section = page.locator("#faq");
    // The browser scrolls, so poll for the settle rather than snapshotting
    // mid-animation.
    await expect
      .poll(async () => (await section.boundingBox())?.y ?? Number.NaN, { timeout: 10_000 })
      .toBeLessThan(200);
    // Cleared of the sticky navbar and sitting in the top band of the viewport.
    const box = await section.boundingBox();
    expect(box!.y).toBeGreaterThan(-40);
  });

  test("every spec table is a full 1px grid with no fills", async ({ page }) => {
    await page.goto("/cad-specs");

    const table = page.locator("table").first();
    await expect(table).toBeVisible(SLOW);

    const cell = table.locator("th").first();
    await expect(cell).toHaveCSS("border-top-width", "1px");
    await expect(cell).toHaveCSS("border-right-width", "1px");
    await expect(cell).toHaveCSS("border-bottom-width", "1px");
    await expect(cell).toHaveCSS("border-left-width", "1px");
    await expect(cell).toHaveCSS("border-top-style", "solid");
    // No fill, and no zebra on the alternating rows.
    await expect(cell).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(table.locator("tbody tr").nth(1).locator("td").first()).toHaveCSS(
      "background-color",
      "rgba(0, 0, 0, 0)",
    );

    // Header row is told apart by weight, not by colour.
    await expect(cell).toHaveCSS("font-weight", "600");
  });

  test("a material card previews gloss and matte", async ({ page }) => {
    await page.goto("/materials");

    const sphere = page.getByRole("button", { name: /Heavyweight cotton/ });
    await expect(sphere).toBeVisible(SLOW);
    await expect(sphere).toHaveAttribute("aria-pressed", "false");
    await expect(sphere).toContainText("Matte");

    await sphere.click();
    await expect(sphere).toHaveAttribute("aria-pressed", "true");
    await expect(sphere).toContainText("Gloss");
  });

  test("contact keeps the studio link in view at 200% CSS zoom", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/contact");
    await page.evaluate(async () => {
      await document.fonts.ready;
      document.documentElement.style.zoom = "2";
    });
    const link = page.getByRole("main").getByRole("link", { name: "Start designing" });
    await expect(link).toBeVisible();
    await link.scrollIntoViewIfNeeded();
    await expect(link).toBeInViewport({ ratio: 0.99 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  });

  test("help explains the limits before collecting any data", async ({ page }) => {
    await page.goto("/contact");
    await expect(page.getByText(/no staffed inbox/)).toBeVisible(SLOW);
    const main = page.getByRole("main");
    await expect(main.locator("form")).toHaveCount(0);
    await expect(main.getByRole("link", { name: "Review my cart" })).toHaveAttribute("href", "/cart");
    await expect(main.getByRole("link", { name: "Find an order" })).toHaveAttribute("href", "/orders");
    await expect(page.getByRole("main")).not.toContainText("TODO");
  });
});

test.describe("the informational pages hold up at five widths", () => {
  test.slow();

  for (const width of [390, 768, 1024, 1280, 1440]) {
    test(`${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/materials");

      await expect(page.getByRole("heading", { level: 1 })).toBeVisible(SLOW);
      await expect(page.getByRole("navigation", { name: "On this page" })).toBeVisible();

      // No horizontal overflow: the chip row and the spec tables scroll inside
      // their own containers instead of widening the document.
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(1);
    });
  }
});

test.describe("footer wiring", () => {
  test.slow();

  const FOOTER_WORDS: { label: string; href: string }[] = [
    { label: "Catalog", href: "/shop" },
    { label: "3D Studio", href: "/studio" },
    { label: "How It Works", href: "/how-it-works" },
    { label: "Materials Library", href: "/materials" },
    { label: "CAD Specs", href: "/cad-specs" },
    { label: "Production Times", href: "/production-times" },
    { label: "Warranty", href: "/warranty" },
    { label: "Help & contact", href: "/contact" },
  ];

  for (const word of FOOTER_WORDS) {
    test(`"${word.label}" navigates to ${word.href}`, async ({ page }) => {
      await page.goto("/");
      // The home page is the heaviest first compile in the suite, so this keeps
      // the budget `test.slow()` gives it rather than capping at 20s.
      await page
        .getByRole("contentinfo")
        .getByRole("link", { name: word.label, exact: true })
        .click();
      await expect(page).toHaveURL(new RegExp(`${word.href}$`), { timeout: 60_000 });
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 30_000 });
    });
  }

  test('the testimonials band\'s "See all reviews" reaches /reviews', async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /See all reviews/ }).click();
    await expect(page).toHaveURL(/\/reviews$/, SLOW);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Creators launch drops without waiting.",
    );
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBe(0);
  });

  test("footer offers working links instead of an inactive signup", async ({ page }) => {
    await page.goto("/");
    const footer = page.getByRole("contentinfo");
    await expect(footer.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
    await expect(footer.locator('input, a[href="#"]')).toHaveCount(0);
  });
});
