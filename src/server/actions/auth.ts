"use server";

import { z } from "zod";

import { prisma } from "@/server/db";
import { requireUser } from "@/server/auth";

const profileSchema = z.object({
  displayName: z.string().trim().min(2).max(80),
});

export type ProfileResult = { ok: true } | { ok: false; error: string };

/**
 * Idempotent first-login profile write. Runs under the service connection
 * (RLS bypassed), so the ownership check is explicit: the row id is the
 * *verified* session user id, never a client-supplied value.
 */
export async function ensureProfile(input: { displayName: string }): Promise<ProfileResult> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Enter a display name between 2 and 80 characters." };
  }

  let userId: string;
  try {
    userId = (await requireUser()).id;
  } catch {
    return { ok: false, error: "Your session expired. Sign in again to continue." };
  }

  try {
    await prisma.profile.upsert({
      where: { id: userId },
      update: {},
      create: { id: userId, displayName: parsed.data.displayName, role: "customer" },
    });
    return { ok: true };
  } catch {
    return { ok: false, error: "We couldn't save your profile. Please try signing in again." };
  }
}
