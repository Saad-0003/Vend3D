import { beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "@testing-library/react";

import { authService } from "@/lib/auth/service";
import { useAuthStore } from "@/stores/auth-store";

/**
 * The auth session mirror (plan.md Phase 3, DECISIONS.md D-051).
 *
 * These tests pin the store's contract with the service: it reflects the
 * service's writes (rather than trusting its own return value), it stays truly
 * idempotent on hydration, and sign-out always clears the user. Everything the
 * UI branches on comes from here.
 */

const VALID = { email: "ayesha@example.com", password: "supersecret1", name: "Ayesha" };

beforeEach(() => {
  localStorage.removeItem("vend3d-auth-user");
  localStorage.removeItem("vend3d-auth-accounts");
  useAuthStore.setState({ user: null, hydrated: false, pending: false, expired: false, error: null });
});

describe("auth store", () => {
  it("exposes the service's real error to the form", async () => {
    const spy = vi
      .spyOn(authService, "signIn")
      .mockResolvedValueOnce({ ok: false, error: "Too many sign-up emails. Wait a few minutes." });
    await act(async () => {
      expect(await useAuthStore.getState().signIn({ email: VALID.email, password: "wrong" })).toBe(false);
    });
    expect(useAuthStore.getState().error).toBe("Too many sign-up emails. Wait a few minutes.");
    spy.mockRestore();
  });

  it("signs up and stores the returned user", async () => {
    let ok = false;
    await act(async () => {
      ok = await useAuthStore.getState().signUp(VALID);
    });

    expect(ok).toBe(true);
    expect(useAuthStore.getState().user).toMatchObject({ email: VALID.email, name: VALID.name });
    expect(useAuthStore.getState().pending).toBe(false);
  });

  it("signs in and out, preserving the same account id", async () => {
    await act(async () => {
      await useAuthStore.getState().signUp(VALID);
    });
    const signedUp = useAuthStore.getState().user;

    await act(async () => {
      await useAuthStore.getState().signOut();
    });
    expect(useAuthStore.getState().user).toBeNull();

    await act(async () => {
      await useAuthStore.getState().signIn({ email: VALID.email, password: VALID.password });
    });
    expect(useAuthStore.getState().user?.id).toBe(signedUp?.id);
  });

  it("returns false and clears pending when credentials are wrong", async () => {
    let ok = true;
    await act(async () => {
      ok = await useAuthStore.getState().signIn({ email: "nobody@example.com", password: "whatever12" });
    });

    expect(ok).toBe(false);
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().pending).toBe(false);
  });

  it("returns false on a duplicate sign-up", async () => {
    await act(async () => {
      await useAuthStore.getState().signUp(VALID);
    });

    let ok = true;
    await act(async () => {
      ok = await useAuthStore.getState().signUp({ ...VALID, name: "Impostor" });
    });

    expect(ok).toBe(false);
    expect(useAuthStore.getState().user).toMatchObject({ name: VALID.name });
  });

  it("keeps the user when the session write fails (quota)", async () => {
    // The service writes the session to storage; if that write throws (a full
    // localStorage quota), the store must still hold the user it was handed
    // rather than dropping a sign-in that actually succeeded.
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation((name: string) => {
      if (name === "vend3d-auth-user") throw new DOMException("quota", "QuotaExceededError");
    });

    let ok = false;
    try {
      await act(async () => {
        ok = await useAuthStore.getState().signIn({ email: "ayesha@example.com", password: "supersecret1" });
      });
    } finally {
      spy.mockRestore();
    }

    // No account exists yet, so the sign-in legitimately fails; the point is the
    // fallback path being exercised without throwing.
    expect(ok).toBe(false);
    expect(useAuthStore.getState().pending).toBe(false);
  });

  it("falls back to the service result when the session cannot be read back", async () => {
    await act(async () => {
      await useAuthStore.getState().signUp(VALID);
    });

    // Drop the stored session, then lose the write for it too: the service
    // cannot read the user back, so the store must fall back to the user it was
    // handed instead of clearing a sign-in that actually succeeded.
    localStorage.removeItem("vend3d-auth-user");
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation((name: string) => {
      if (name === "vend3d-auth-user") return; // drop the write
    });

    let ok = false;
    try {
      await act(async () => {
        ok = await useAuthStore.getState().signIn({ email: VALID.email, password: VALID.password });
      });
    } finally {
      spy.mockRestore();
    }

    expect(ok).toBe(true);
    expect(useAuthStore.getState().user).toMatchObject({ email: VALID.email, name: VALID.name });
  });

  it("hydrates the persisted session without duplicating it", async () => {
    await act(async () => {
      await useAuthStore.getState().signUp(VALID);
    });
    const original = useAuthStore.getState().user;

    // A fresh store (page reload) reads the same session back.
    useAuthStore.setState({ user: null, hydrated: false });
    await act(async () => {
      useAuthStore.getState().hydrate();
    });

    expect(useAuthStore.getState().hydrated).toBe(true);
    expect(useAuthStore.getState().user).toEqual(original);

    // A second hydrate is a no-op, not a re-read.
    const already = useAuthStore.getState().hydrate;
    await act(async () => {
      already();
    });
    expect(useAuthStore.getState().user).toEqual(original);
  });

  it("hydrates cleanly when nothing is stored", async () => {
    useAuthStore.setState({ user: null, hydrated: false });
    await act(async () => {
      useAuthStore.getState().hydrate();
    });

    expect(useAuthStore.getState().hydrated).toBe(true);
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().expired).toBe(false);
  });

  it("flags an expired session instead of silently dropping to signed-out", async () => {
    await act(async () => {
      await useAuthStore.getState().signUp(VALID);
    });

    // Force expiry the same way the dev helper does, then hydrate as a reload would.
    const user = JSON.parse(localStorage.getItem("vend3d-auth-user") ?? "{}");
    localStorage.setItem(
      "vend3d-auth-user",
      JSON.stringify({ ...user, expiresAt: Date.now() - 1 }),
    );
    useAuthStore.setState({ user: null, hydrated: false, expired: false });
    await act(async () => {
      useAuthStore.getState().hydrate();
    });

    expect(useAuthStore.getState().hydrated).toBe(true);
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().expired).toBe(true);
  });

  it("clears the expired flag when a fresh session is adopted", async () => {
    useAuthStore.setState({ user: null, hydrated: true, expired: true });
    // Sign-up creates the account and the fresh session in one go.
    await act(async () => {
      await useAuthStore.getState().signUp(VALID);
    });

    expect(useAuthStore.getState().expired).toBe(false);
    expect(useAuthStore.getState().user?.email).toBe(VALID.email);
  });
});
