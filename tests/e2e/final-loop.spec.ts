import { expect, test } from "@playwright/test";

import { seedCart } from "./seed-cart";

const SLOW = { timeout: 30_000 };
test.use({ reducedMotion: "reduce" });
test.setTimeout(180_000);

/** A full signed-in walk with console/hydration assertions on every surface. */
test("all screens and checkout steps render without console errors", async ({ page }) => {
  await seedCart(page);
  await page.addInitScript(() => {
    const order = {
      id: "ord-loop-1",
      checkoutKey: "key-loop-1",
      status: "PAID",
      createdAt: "2026-11-26T14:32:00.000Z",
      items: [
        {
          id: "loop-item",
          slug: "heavyweight-boxy-tee",
          name: "Heavyweight Boxy Tee",
          configuration: {
            version: 1,
            slug: "heavyweight-boxy-tee",
            parts: { body: { color: "#1b1b1d", finish: 2 } },
            extras: { size: "M" },
            engrave: { enabled: false, text: "", font: "", color: "#f2f0eb", depthMm: 0.12, sizePct: 70 },
            decal: null,
          },
          thumbnail: "",
          qty: 2,
          unitCents: 4800,
        },
      ],
      itemCount: 2,
      subtotalCents: 9600,
      shippingCents: 0,
      shippingMethodId: "standard",
      totalCents: 9600,
      address: {
        fullName: "Ayesha Khan",
        email: "ayesha@example.com",
        phone: "+92 300 1234567",
        address: "House 12, Street 4, Gulberg",
        city: "Lahore",
        province: "Punjab",
        postalCode: "54000",
      },
      cardBrand: "VISA",
      cardLast4: "4242",
      statusHistory: [],
    };
    localStorage.setItem("vend3d-orders", JSON.stringify({ state: { orders: [order] }, version: 0 }));
  });

  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push("pageerror: " + String(error).slice(0, 200)));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push("console: " + message.text().slice(0, 200));
    if (message.type() === "warning" && /hydrat/i.test(message.text())) {
      errors.push("hydration: " + message.text().slice(0, 200));
    }
  });

  for (const route of [
    "/",
    "/shop",
    "/products/heavyweight-boxy-tee",
    "/cart",
    "/checkout",
    "/order/ord-loop-1",
    "/login",
    "/signup",
    "/orders",
    "/designs",
    "/admin",
  ]) {
    await page.goto(route);
    await expect(page.locator("body")).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.readyState)).toBe("complete");
  }

  // Every checkout step, then the confirmation route.
  await page.goto("/checkout");
  const checkout = page.getByRole("region", { name: "Checkout" });
  await checkout.getByLabel("Email").fill("ayesha@example.com");
  await checkout.getByLabel("Full name").fill("Ayesha Khan");
  await checkout.getByLabel("Phone").fill("+92 300 1234567");
  await checkout.getByLabel("Street address").fill("House 12, Street 4, Gulberg");
  await checkout.getByLabel("City").fill("Lahore");
  await checkout.getByLabel("Province").click();
  await page.getByRole("option", { name: "Punjab" }).click();
  await checkout.getByRole("radio", { name: /Standard/ }).check();
  await checkout.getByRole("button", { name: "Continue to payment" }).click();
  await expect(checkout.getByRole("button", { name: "Continue to review" })).toBeVisible(SLOW);

  await checkout.getByLabel("Card number").fill("4242424242424242");
  await checkout.getByLabel("Cardholder name").fill("Ayesha Khan");
  await checkout.getByLabel("Expiry").fill("1230");
  await checkout.getByLabel("CVC").fill("123");
  await checkout.getByRole("button", { name: "Continue to review" }).click();
  await expect(checkout.getByRole("button", { name: "Place order" })).toBeVisible(SLOW);

  await checkout.getByRole("checkbox").check();
  await checkout.getByRole("button", { name: "Place order" }).click();
  await expect(page).toHaveURL(/\/order\/ord-/, SLOW);
  await expect(page.getByRole("heading", { name: /order is in production/i })).toBeVisible(SLOW);

  expect(errors, errors.join("\n")).toEqual([]);
});
