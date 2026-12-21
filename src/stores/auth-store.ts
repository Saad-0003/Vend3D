"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { pushProfileUpdate } from "@/lib/backend-sync";
import { authService } from "@/lib/auth/service";
import { setCachedUser } from "@/lib/auth/session-cache";
import type { AuthUser, ProfileUpdateInput } from "@/lib/auth/schemas";
/**
 * Auth session mirror (plan.md Phase 3, DECISIONS.md D-051).
 *
 * Phase 3 makes the server the source of truth — Supabase session cookies,
 * `middleware.ts` refresh and `requireUser()` on every action. Until then this
 * store holds the signed-in user so the navbar, the dialog, the guard and the
 * full pages all agree on one state.
 *
 * It is the *only* thing the UI touches: the actions below are the same four
 * the real service exposes, so the swap is this file's body and nothing else.
 */

export type { AuthUser };

type AuthState = {
  user: AuthUser | null;
  /** False until localStorage has been read, so the UI never flashes signed-out. */
  hydrated: boolean;
  /** True while a sign-in or sign-up request is in flight. */
  pending: boolean;
  /** Last actionable service error, shown verbatim by the auth form. */
  error: string | null;
  /** Non-fatal profile outcome, e.g. name saved but the avatar upload failed. */
  profileWarning: string | null;
  /**
   * True when a session existed but its expiry has passed (mock TTL, D-093).
   * Distinct from signed-out so the guards can show the recovery dialog that
   * returns the shopper to the screen they were on, instead of a flat redirect.
   */
  expired: boolean;
};

type AuthActions = {
  /** Returns true on success so callers can navigate or close their dialog. */
  signIn: (input: { email: string; password: string }) => Promise<boolean>;
  signUp: (input: { email: string; password: string; name: string }) => Promise<boolean>;
  signOut: () => Promise<void>;
  /** `force` re-reads the server session after the Supabase service is installed. */
  hydrate: (force?: boolean) => Promise<void>;
  /** Saves name/avatar through the server action; falls back to the local mirror offline. */
  updateProfile: (input: ProfileUpdateInput) => Promise<boolean>;
};

/** Builds the next identity from the canonical profile the server persisted. */
function withProfile(
  user: AuthUser,
  profile: { displayName: string; avatarUrl: string | null },
): AuthUser {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    name: profile.displayName,
    ...(profile.avatarUrl ? { avatarUrl: profile.avatarUrl } : {}),
  };
}

/**
 * Adopts a successful result. Preferring what actually persisted matters: the
 * guard and `hydrate()` both read storage, so the store must hold the identity
 * the rest of the app will see. The fallback covers a storage write that was
 * lost (a full quota), where the session cannot be read back. A fresh session
 * also clears any expired flag a guard may have tripped.
 */
function adoptSession(set: (partial: Partial<AuthState>) => void, user: AuthUser): void {
  set({ user: authService.getCurrentUser() ?? user, expired: false });
}

export const useAuthStore = create<AuthState & AuthActions>()(
  persist(
    (set, get) => ({
      user: null,
      hydrated: false,
      pending: false,
      expired: false,
      error: null,
      profileWarning: null,

      async signIn(input) {
        set({ pending: true });
        try {
          const result = await authService.signIn(input);
          if (!result.ok) {
            set({ error: result.error });
            return false;
          }
          set({ error: null });
          adoptSession(set, result.user);
          return true;
        } finally {
          set({ pending: false });
        }
      },

      async signUp(input) {
        set({ pending: true });
        try {
          const result = await authService.signUp(input);
          if (!result.ok) {
            set({ error: result.error });
            return false;
          }
          set({ error: null });
          // Confirmation-based sign-up has no session: don't claim a signed-in
          // user while the shopper is on their way to the check-email screen.
          if (!result.needsConfirmation) adoptSession(set, result.user);
          return true;
        } finally {
          set({ pending: false });
        }
      },

      async signOut() {
        set({ pending: true });
        try {
          await authService.signOut();
          set({ user: null, expired: false, error: null, profileWarning: null });
        } finally {
          set({ pending: false });
        }
      },

      async hydrate(force = false) {
        if (get().hydrated && !force) return;
        // Let the persisted partial land before the service read: the store's
        // own persisted snapshot can be stale (e.g. a role rewritten in the
        // service session), and the service read must be the final word.
        await useAuthStore.persist.rehydrate();
        // The async read verifies the cookie session (and refreshes it in
        // middleware); the mock resolves this synchronously for unit tests.
        const state =
          (await authService.hydrateSession?.()) ?? authService.getSessionState();
        if (state.status === "active") {
          set({ user: authService.getCurrentUser() ?? state.user, expired: false, hydrated: true });
        } else {
          set({ user: null, expired: state.status === "expired", hydrated: true });
        }
      },

      async updateProfile(input) {
        const current = get().user;
        if (!current) {
          set({ error: "Your session expired. Sign in again to save." });
          return false;
        }
        set({ pending: true, error: null, profileWarning: null });
        try {
          const result = await pushProfileUpdate(input);
          if (get().user?.id !== current.id) return false;
          if (result && !result.ok) {
            set({ error: result.error });
            return false;
          }
          if (result?.ok) {
            const next = withProfile(current, result.profile);
            // Keep the Supabase session cache in step: the next hydrate() prefers it.
            setCachedUser(next);
            set({ user: next, error: null, profileWarning: result.warning ?? null });
            return true;
          }

          // Server unreachable (browser-local mode or offline): keep the edit local.
          const local = authService.updateProfile
            ? await authService.updateProfile(input)
            : null;
          if (!local || !local.ok) {
            set({
              error:
                local && !local.ok
                  ? local.error
                  : "We couldn't reach the server. Check your connection and try again.",
            });
            return false;
          }
          const next = withProfile(current, local.profile);
          set({ user: next, error: null, profileWarning: local.warning ?? null });
          return true;
        } catch {
          set({ error: "We couldn't save your profile. Try again." });
          return false;
        } finally {
          set({ pending: false });
        }
      },
    }),
    {
      name: "vend3d-auth",
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      // Only the persisted session. `pending` is per-visit.
      partialize: (s) => ({ user: s.user }),
    },
  ),
);
