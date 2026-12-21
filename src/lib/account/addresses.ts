import { z } from "zod";
import { detailsSchema } from "@/lib/checkout/schemas";

export const addressSchema = detailsSchema.omit({ email: true, shippingMethodId: true }).extend({
  id: z.string().uuid(),
  label: z.string().trim().min(1, "Add an address label").max(40),
  postalCode: z.string().trim().max(12),
});

export const bookSchema = z.object({
  revision: z.number().int().nonnegative(),
  entries: z.array(addressSchema).max(12, "Save up to 12 addresses"),
});

export type AddressBook = z.infer<typeof bookSchema>;
export type Address = z.infer<typeof addressSchema>;
