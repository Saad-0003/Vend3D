import { expect, it } from "vitest";
import { bookSchema } from "@/lib/account/addresses";

it("limits saved addresses and strips untrusted owner data", () => {
  const entry = { id: crypto.randomUUID(), label: "Home", fullName: "Sample User",
    address: "Sample Street", city: "Lahore", phone: "03001234567", province: "Punjab", postalCode: "" };
  expect(bookSchema.parse({ userId: "other", revision: 0, entries: [entry] })).toEqual({ revision: 0, entries: [entry] });
  expect(bookSchema.safeParse({ revision: 1, entries: Array(13).fill(entry) }).success).toBe(false);
  expect(bookSchema.safeParse({ revision: 1, entries: [{ ...entry, phone: "" }] }).success).toBe(false);
});
