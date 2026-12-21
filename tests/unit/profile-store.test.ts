import { beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "@testing-library/react";

import { getCachedUser, resetCachedUser } from "@/lib/auth/session-cache";
import { useAuthStore } from "@/stores/auth-store";

const pushProfileUpdate = vi.hoisted(() => vi.fn());
vi.mock("@/lib/backend-sync", () => ({ pushProfileUpdate }));

const VALID = { email: "ayesha@example.com", password: "supersecret1", name: "Ayesha" };
const AVATAR = "data:image/png;base64,AAAA";

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.removeItem("vend3d-auth-user");
  localStorage.removeItem("vend3d-auth-accounts");
  resetCachedUser();
  useAuthStore.setState({
    user: null,
    hydrated: false,
    pending: false,
    expired: false,
    error: null,
    profileWarning: null,
  });
});

async function signUp() {
  await act(async () => {
    await useAuthStore.getState().signUp(VALID);
  });
}

describe("auth store profile updates", () => {
  it("applies the server's canonical profile to the store and session cache", async () => {
    await signUp();
    pushProfileUpdate.mockResolvedValueOnce({
      ok: true,
      profile: { displayName: "Ayesha Khan", avatarUrl: "https://cdn/avatar.png?v=123" },
    });

    let ok = false;
    await act(async () => {
      ok = await useAuthStore.getState().updateProfile({
        displayName: "Ayesha Khan",
        avatarDataUrl: AVATAR,
      });
    });

    expect(ok).toBe(true);
    expect(pushProfileUpdate).toHaveBeenCalledWith({
      displayName: "Ayesha Khan",
      avatarDataUrl: AVATAR,
    });
    expect(useAuthStore.getState().user).toMatchObject({
      name: "Ayesha Khan",
      avatarUrl: "https://cdn/avatar.png?v=123",
    });
    expect(getCachedUser()).toMatchObject({
      name: "Ayesha Khan",
      avatarUrl: "https://cdn/avatar.png?v=123",
    });
    expect(useAuthStore.getState().pending).toBe(false);
    expect(useAuthStore.getState().profileWarning).toBeNull();
  });

  it("surfaces a server rejection without changing the user", async () => {
    await signUp();
    pushProfileUpdate.mockResolvedValueOnce({
      ok: false,
      error: "Too many profile updates. Try again in a minute.",
    });

    let ok = true;
    await act(async () => {
      ok = await useAuthStore.getState().updateProfile({ displayName: "Ayesha Khan" });
    });

    expect(ok).toBe(false);
    expect(useAuthStore.getState().error).toBe("Too many profile updates. Try again in a minute.");
    expect(useAuthStore.getState().user?.name).toBe("Ayesha");
  });

  it("keeps the saved name and exposes the warning when the photo upload fails", async () => {
    await signUp();
    pushProfileUpdate.mockResolvedValueOnce({
      ok: true,
      profile: { displayName: "Ayesha Khan", avatarUrl: null },
      warning: "Name saved; photo upload failed — try a smaller PNG/JPG.",
    });

    let ok = false;
    await act(async () => {
      ok = await useAuthStore.getState().updateProfile({
        displayName: "Ayesha Khan",
        avatarDataUrl: AVATAR,
      });
    });

    expect(ok).toBe(true);
    expect(useAuthStore.getState().user).toMatchObject({ name: "Ayesha Khan" });
    expect(useAuthStore.getState().user?.avatarUrl).toBeUndefined();
    expect(useAuthStore.getState().profileWarning).toBe(
      "Name saved; photo upload failed — try a smaller PNG/JPG.",
    );
  });

  it("falls back to the browser-local mirror when the server is unreachable", async () => {
    await signUp();
    pushProfileUpdate.mockResolvedValueOnce(null);

    let ok = false;
    await act(async () => {
      ok = await useAuthStore.getState().updateProfile({
        displayName: "Ayesha K",
        avatarDataUrl: AVATAR,
      });
    });

    expect(ok).toBe(true);
    expect(useAuthStore.getState().user).toMatchObject({ name: "Ayesha K", avatarUrl: AVATAR });

    // A reload rehydrates from the same local session and keeps the edit.
    useAuthStore.setState({ user: null, hydrated: false });
    await act(async () => {
      await useAuthStore.getState().hydrate();
    });
    expect(useAuthStore.getState().user).toMatchObject({ name: "Ayesha K", avatarUrl: AVATAR });
  });

  it("refuses to update when nobody is signed in", async () => {
    let ok = true;
    await act(async () => {
      ok = await useAuthStore.getState().updateProfile({ displayName: "Ayesha K" });
    });

    expect(ok).toBe(false);
    expect(pushProfileUpdate).not.toHaveBeenCalled();
    expect(useAuthStore.getState().error).toBe("Your session expired. Sign in again to save.");
  });
});
