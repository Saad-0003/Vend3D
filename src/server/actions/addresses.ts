"use server";

import { requireUser } from "@/server/auth";
import { prisma } from "@/server/db";
import { allow, LIMITS } from "@/server/rate-limit";
import { bookSchema, type AddressBook } from "@/lib/account/addresses";

export async function readAddressBook(): Promise<AddressBook> {
  const { id: userId } = await requireUser();
  const row = await prisma.addressBook.findUnique({ where: { userId } });
  return bookSchema.parse(row ?? { revision: 0, entries: [] });
}

export async function saveAddressBook(input: unknown): Promise<AddressBook> {
  const { id: userId } = await requireUser();
  const { revision, entries } = bookSchema.parse(input);
  if (!(await allow(`address:${userId}`, LIMITS.profileUpdate.max, LIMITS.profileUpdate.window))) {
    throw new Error("Try again in a minute.");
  }
  if (revision === 0) {
    await prisma.addressBook.create({ data: { userId, entries } });
  } else {
    const result = await prisma.addressBook.updateMany({
      where: { userId, revision },
      data: { entries, revision: { increment: 1 } },
    });
    if (!result.count) throw new Error("Reload your addresses and try again.");
  }
  return { entries, revision: revision + 1 };
}
