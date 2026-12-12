"use client";

import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";

import { ensureProfile } from "@/server/actions/auth";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  AuthResult,
  AuthUser,
  SignInInput,
  SignUpInput,
} from "@/lib/auth/schemas";
import type { MockAuthService, MockSessionState } from "@/lib/auth/service";

/**
 * Supabase implementation of the AuthService contract (plan.md Phase 3). The
 * browser client owns cookie-based sessions; middleware refreshes them. The
 * synchronous `getCurrentUser()` the UI expects is a cache kept warm by
 * `hydrateSession()` and Supabase's auth listener — the server remains the
 * authority for every protected action.
 */
let cachedUser: AuthUser | null = null;
let listening = false;

/** Test hook: module-level cache must not leak between isolated unit cases. */
export function resetSupabaseAuthCache(): void {
  cachedUser = null;
}

function displayNameFor(user: User): string {
  const meta = user.user_metadata?.display_name;
  return (
    (typeof meta === "string" && meta.trim()) ||
    user.email?.split("@")[0] ||
    "there"
  );
}

async function toAuthUser(user: User): Promise<AuthUser> {
  const supabase = getSupabaseBrowserClient();
  const { data: profile } = await supabase
    .from("Profile")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  return {
    id: user.id,
    email: user.email ?? "",
    name: displayNameFor(user),
    role: profile?.role === "admin" ? "admin" : "user",
  };
}

function attachListener(): void {
  if (listening) return;
  listening = true;
  const supabase = getSupabaseBrowserClient();
  supabase.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
    if (!session?.user) {
      cachedUser = null;
      return;
    }
    void toAuthUser(session.user).then((user) => {
      cachedUser = user;
    });
  });
}

function friendlyError(error: unknown, fallback: string): string {
  const message = error instanceof Error ? error.message : "";
  if (/invalid login credentials/i.test(message)) return "Incorrect email or password.";
  if (/email not confirmed/i.test(message)) {
    return "Check your email to confirm your account, then sign in.";
  }
  if (/already registered/i.test(message)) {
    return "An account with this email already exists. Try signing in.";
  }
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code: unknown }).code)
      : "";
  if (code === "over_email_send_rate_limit" || /rate limit|too many requests/i.test(message)) {
    return "Too many sign-up emails were sent recently. Wait a few minutes and try again.";
  }
  return fallback;
}

export const supabaseAuthService: MockAuthService = {
  async signIn(input: SignInInput): Promise<AuthResult> {
    attachListener();
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: input.email.trim(),
      password: input.password,
    });
    if (error || !data.user) {
      return { ok: false, error: friendlyError(error, "We couldn't sign you in. Try again.") };
    }

    const profile = await ensureProfile({ displayName: displayNameFor(data.user) });
    if (!profile.ok) return { ok: false, error: profile.error };

    await this.hydrateSession?.();
    return { ok: true, user: cachedUser ?? (await toAuthUser(data.user)) };
  },

  async signUp(input: SignUpInput): Promise<AuthResult> {
    attachListener();
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: { data: { display_name: input.name.trim() } },
    });
    if (error || !data.user) {
      return { ok: false, error: friendlyError(error, "We couldn't create your account. Try again.") };
    }

    // With email confirmation enabled there is no session yet: report success
    // without caching a signed-in user so the check-email screen stays honest.
    if (!data.session) {
      return {
        ok: true,
        needsConfirmation: true,
        user: {
          id: data.user.id,
          email: data.user.email ?? input.email,
          name: input.name.trim(),
          role: "user",
        },
      };
    }

    const profile = await ensureProfile({ displayName: input.name.trim() });
    if (!profile.ok) return { ok: false, error: profile.error };
    await this.hydrateSession?.();
    return { ok: true, user: cachedUser ?? (await toAuthUser(data.user)) };
  },

  async signOut() {
    cachedUser = null;
    await getSupabaseBrowserClient().auth.signOut();
  },

  getCurrentUser() {
    return cachedUser;
  },

  getSessionState(): MockSessionState {
    return cachedUser ? { status: "active", user: cachedUser } : { status: "signed-out" };
  },

  async hydrateSession(): Promise<MockSessionState> {
    attachListener();
    const supabase = getSupabaseBrowserClient();
    const { data } = await supabase.auth.getSession();
    if (!data.session?.user) {
      cachedUser = null;
      return { status: "signed-out" };
    }
    cachedUser = await toAuthUser(data.session.user);
    return { status: "active", user: cachedUser };
  },
};
