import { expect, test } from "@playwright/test";

const SLOW = { timeout: 30_000 };
test.use({ reducedMotion: "reduce" });
test.setTimeout(120_000);

function seedOrders(page: import("@playwright/test").Page, itemCount: number) {
  return page.addInitScript((count) => {
    const config = {
      version: 1,
      slug: "heavyweight-boxy-tee",
      parts: { body: { color: "#1b1b1d", finish: 2 } },
      extras: { size: "M" },
      engrave: { enabled: true, text: "DEMO", font: "mono", color: "#f2f0eb", depthMm: 0.12, sizePct: 70 },
      decal: { name: "logo.png", zone: "chest", scale: 1, rotation: 0, offsetX: 0, offsetY: 0, avoidSeams: true },
    };
    const items = Array.from({ length: count }, (_, i) => ({
      id: `item-${i}`,
      slug: "heavyweight-boxy-tee",
      name: `Heavyweight Boxy Tee ${i + 1}`,
      configuration: config,
      thumbnail: "",
      qty: 1,
      unitCents: 4800,
    }));
    const order = {
      id: `ord-receipt-${count}`,
      checkoutKey: `key-${count}`,
      status: "PAID",
      createdAt: "2026-11-26T14:32:00.000Z",
      items,
      itemCount: count,
      subtotalCents: 4800 * count,
      shippingCents: 0,
      shippingMethodId: "standard",
      totalCents: 4800 * count,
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
  }, itemCount);
}

for (const count of [1, 3, 6]) {
  test(`receipt with ${count} item(s) prints on exactly one A4 page`, async ({ page }) => {
    await seedOrders(page, count);
    await page.goto(`/order/ord-receipt-${count}`);
    await expect(page.getByRole("heading", { name: /order is in production/i })).toBeVisible(SLOW);

    // Screen: dedicated receipt hidden, normal order page intact.
    await expect(page.locator(".print-receipt")).toBeHidden();
    await expect(page.getByRole("button", { name: "Print receipt" })).toBeVisible();

    // Print emulation: only the receipt text remains.
    await page.emulateMedia({ media: "print" });
    const printedText = await page.evaluate(() => document.body.innerText);
    expect(printedText).toContain("DEMO RECEIPT / NO REAL CHARGE");
    expect(printedText).toContain("PAID (DEMO)");
    expect(printedText).toContain("Finish: Matte");
    expect(printedText).not.toContain("DISPATCH BULLETIN");
    expect(printedText).not.toContain("Print receipt");
    expect(printedText).not.toContain("Back to shop");

    const pdf = await page.pdf({ format: "A4", printBackground: true });
    const pages = pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)?.length ?? 0;
    expect(pages, `expected one page, got ${pages}`).toBe(1);
  });
}
