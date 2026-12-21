import { describe, expect, it } from "vitest";

import { DEFAULT_DETAILS, detailsSchema, placeOrderServerSchema } from "@/lib/checkout/schemas";

/**
 * The checkout form labels postal code optional. The server payload must accept
 * the same blank value, otherwise a valid order is silently never written.
 */
const payload = {
  reviewed: [{ id: "line-1", qty: 1, unitCents: 4800 }],
  checkoutKey: "11111111-1111-4111-8111-111111111111",
  shippingMethodId: "standard",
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
} as const;

describe("checkout detail schemas", () => {
  it("accepts a filled postal code on both sides", () => {
    expect(
      detailsSchema.safeParse({
        ...DEFAULT_DETAILS,
        ...payload.address,
        shippingMethodId: "standard",
      }).success,
    ).toBe(true);
    expect(placeOrderServerSchema.safeParse(payload).success).toBe(true);
  });

  it("accepts a blank or missing postal code on both sides", () => {
    expect(
      detailsSchema.safeParse({
        ...DEFAULT_DETAILS,
        ...payload.address,
        postalCode: "",
        shippingMethodId: "standard",
      }).success,
    ).toBe(true);

    const blank = placeOrderServerSchema.safeParse({
      ...payload,
      address: { ...payload.address, postalCode: "" },
    });
    expect(blank.success).toBe(true);
    if (blank.success) expect(blank.data.address.postalCode).toBe("");

    const missing = placeOrderServerSchema.safeParse({
      ...payload,
      address: { ...payload.address, postalCode: undefined },
    });
    expect(missing.success).toBe(true);
    if (missing.success) expect(missing.data.address.postalCode).toBe("");
  });

  it("still rejects an oversized postal code", () => {
    const result = placeOrderServerSchema.safeParse({
      ...payload,
      address: { ...payload.address, postalCode: "1234567890123" },
    });
    expect(result.success).toBe(false);
  });

  it("never lets card data through the server payload", () => {
    const result = placeOrderServerSchema.safeParse({
      ...payload,
      cardNumber: "4242424242424242",
      expiry: "12/30",
      cvc: "123",
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data).not.toHaveProperty("cardNumber");
    expect(result.data).not.toHaveProperty("expiry");
    expect(result.data).not.toHaveProperty("cvc");
  });
});
