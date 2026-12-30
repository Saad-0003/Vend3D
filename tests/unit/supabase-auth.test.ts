import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import { forbiddenRedirect, isAdminRoute, isProtected, loginRedirect } from "@/lib/supabase/middleware";

const mocks = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  from: vi.fn(),
  ensureProfile: vi.fn(),
}));

vi.mock("@/lib/supabase/client", () => ({
  getSupabaseBrowserClient: () => ({
    auth: {
      signInWithPassword: mocks.signInWithPassword,
      signUp: mocks.signUp,
      signOut: mocks.signOut,
      getSession: mocks.getSession,
      onAuthStateChange: mocks.onAuthStateChange,
    },
    from: mocks.from,
  }),
}));

vi.mock("@/server/actions/auth", () => ({ ensureProfile: mocks.ensureProfile }));

import { resetSupabaseAuthCache, supabaseAuthService } from "@/lib/auth/supabase-service";

const USER = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "shopper@example.com",
  user_metadata: { display_name: "Shopper" },
};

function profileRole(role: string) {
  mocks.from.mockReturnValue({
    select: () => ({
      eq: () => ({
        maybeSingle: async () => ({ data: { role, displayName: null, avatarUrl: null } }),
      }),
    }),
  });
}

describe("middleware route rules (Phase 3)", () => {
  it("guards exactly the protected prefixes", () => {
    expect(isProtected("/account")).toBe(true);
    expect(isProtected("/accountish")).toBe(false);
    expect(isProtected("/cart")).toBe(true);
    expect(isProtected("/admin/orders/1")).toBe(true);
    expect(isProtected("/products/tee")).toBe(false);
    expect(isAdminRoute("/admin")).toBe(true);
    expect(isAdminRoute("/adminish")).toBe(false);
  });

  it("keeps the return target in the login redirect", () => {
    const request = new NextRequest("http://localhost:3000/admin/orders?tab=all");
    expect(loginRedirect(request).headers.get("location")).toContain(
      encodeURIComponent("/admin/orders?tab=all"),
    );
    expect(forbiddenRedirect(request).headers.get("location")).toContain("/forbidden");
  });
});

describe("supabaseAuthService (Phase 3)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetSupabaseAuthCache();
    mocks.ensureProfile.mockResolvedValue({ ok: true });
    mocks.getSession.mockResolvedValue({ data: { session: { user: USER } } });
    profileRole("customer");
  });

  it("signs in, ensures a profile and caches the verified user", async () => {
    mocks.signInWithPassword.mockResolvedValue({ data: { user: USER, session: {} }, error: null });
    const result = await supabaseAuthService.signIn({ email: USER.email, password: "secret123" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.user).toMatchObject({ id: USER.id, email: USER.email, name: "Shopper" });
    expect(mocks.ensureProfile).toHaveBeenCalledWith({ displayName: "Shopper" });
    expect(supabaseAuthService.getCurrentUser()?.id).toBe(USER.id);
  });

  it("reads the admin role from the Profile row", async () => {
    profileRole("admin");
    const state = (await supabaseAuthService.hydrateSession?.()) ?? ({ status: "signed-out" } as const);
    expect(state.status).toBe("active");
    if (state.status !== "active") return;
    expect(state.user.role).toBe("admin");
  });

  it("prefers the Profile display name and avatar over user metadata", async () => {
    const select = vi.fn(() => ({
      eq: () => ({
        maybeSingle: async () => ({
          data: {
            role: "customer",
            displayName: "Profile Name",
            avatarUrl: "https://cdn.example/avatar.png?v=1",
          },
        }),
      }),
    }));
    mocks.from.mockReturnValue({ select });

    const state = (await supabaseAuthService.hydrateSession?.()) ?? ({ status: "signed-out" } as const);
    expect(state.status).toBe("active");
    if (state.status !== "active") return;
    expect(select).toHaveBeenCalledWith("role, displayName, avatarUrl");
    expect(state.user.name).toBe("Profile Name");
    expect(state.user.avatarUrl).toBe("https://cdn.example/avatar.png?v=1");
  });

  it("falls back to user metadata when the Profile row is missing", async () => {
    mocks.from.mockReturnValue({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }),
    });

    const state = (await supabaseAuthService.hydrateSession?.()) ?? ({ status: "signed-out" } as const);
    expect(state.status).toBe("active");
    if (state.status !== "active") return;
    expect(state.user.name).toBe("Shopper");
    expect(state.user.avatarUrl).toBeUndefined();
  });

  it("does not cache a user when email confirmation is pending", async () => {
    mocks.signUp.mockResolvedValue({ data: { user: USER, session: null }, error: null });
    const result = await supabaseAuthService.signUp({
      email: USER.email,
      password: "secret123",
      name: "Shopper",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.needsConfirmation).toBe(true);
    expect(supabaseAuthService.getCurrentUser()).toBeNull();
  });

  it("maps Supabase auth errors to actionable copy", async () => {
    mocks.signInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: new Error("Invalid login credentials"),
    });
    const result = await supabaseAuthService.signIn({ email: USER.email, password: "wrong" });
    expect(result).toEqual({ ok: false, error: "Incorrect email or password." });
  });

  it("handles provider errors without caching a new identity", async () => {
    const input = { email: USER.email, password: "demo-only", name: "Sample" };
    for (const [error, pattern] of [
      [new Error("Email not confirmed"), /confirm your account/],
      [new Error("already registered"), /already exists/],
      [{ code: "over_email_send_rate_limit" }, /Too many/],
      [new Error("offline"), /create your account/],
    ] as const) {
      mocks.signUp.mockResolvedValue({ data: {}, error });
      const result = await supabaseAuthService.signUp(input);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toMatch(pattern);
    }
    mocks.signUp.mockResolvedValue({ data: { user: USER, session: {} }, error: null });
    mocks.ensureProfile.mockResolvedValueOnce({ ok: false, error: "Try again" });
    expect((await supabaseAuthService.signUp(input)).ok).toBe(false);
    expect((await supabaseAuthService.signUp(input)).ok).toBe(true);
    expect(supabaseAuthService.getSessionState().status).toBe("active");
    mocks.signOut.mockResolvedValueOnce({ error: new Error("offline") });
    await expect(supabaseAuthService.signOut()).rejects.toThrow();
    mocks.signOut.mockResolvedValueOnce({ error: null });
    await supabaseAuthService.signOut();
    expect(supabaseAuthService.getSessionState().status).toBe("signed-out");
    mocks.getSession.mockResolvedValue({ data: { session: null } });
    expect(await supabaseAuthService.hydrateSession?.()).toEqual({ status: "signed-out" });
  });
});
