import { prisma } from "@/server/db";

/**
 * Postgres sliding-window limiter (ARCHITECTURE.md §8). Call at the top of a
 * protected server action; a false verdict means "reject this attempt".
 * Keys are always built from trusted ids (or a hashed IP), never raw input.
 */
export async function allow(key: string, max: number, windowSeconds: number): Promise<boolean> {
  try {
    const rows = await prisma.$queryRaw<{ allowed: boolean }[]>`
      select public.check_rate_limit(${key}, ${max}, ${windowSeconds}) as allowed
    `;
    return rows[0]?.allowed === true;
  } catch {
    // A limiter outage must not lock out every action; the app stays usable.
    return true;
  }
}

export const LIMITS = {
  designSave: { max: 30, window: 60 },
  checkout: { max: 10, window: 60 },
  profileUpdate: { max: 10, window: 60 },
  adminMutation: { max: 60, window: 60 },
} as const;
