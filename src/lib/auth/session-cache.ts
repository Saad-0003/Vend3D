import type { AuthUser } from "@/lib/auth/schemas";

/**
 * The synchronous mirror of the Supabase session user.
 *
 * `getCurrentUser()` is read during render by the guards, while the real
 * session verification is async, so the last verified user is cached here.
 * Profile edits write through this module as well, keeping a store update and
 * the next `hydrateSession()` read in agreement.
 */
let cachedUser: AuthUser | null = null;

export function getCachedUser(): AuthUser | null {
  return cachedUser;
}

export function setCachedUser(user: AuthUser | null): void {
  cachedUser = user;
}

export function resetCachedUser(): void {
  cachedUser = null;
}
