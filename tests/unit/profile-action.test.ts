import { beforeEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => {
  const prisma = {
    profile: {
      upsert: vi.fn(),
    },
  };
  const requireUser = vi.fn();
  const allow = vi.fn();
  const uploadThumbnail = vi.fn();
  return { prisma, requireUser, allow, uploadThumbnail };
});

vi.mock("@/server/db", () => ({ prisma: fake.prisma }));
vi.mock("@/server/auth", () => ({ requireUser: fake.requireUser }));
vi.mock("@/server/rate-limit", async () => {
  const actual = await vi.importActual<typeof import("@/server/rate-limit")>("@/server/rate-limit");
  return { ...actual, allow: fake.allow };
});
vi.mock("@/server/supabase-admin", async () => {
  const actual =
    await vi.importActual<typeof import("@/server/supabase-admin")>("@/server/supabase-admin");
  return { ...actual, uploadThumbnail: fake.uploadThumbnail };
});

import { updateProfile } from "@/server/actions/profile";

const PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8AAAwAB/wFjxrAAAAAASUVORK5CYII=";
const PNG_URL = "https://project.supabase.co/storage/v1/object/public/thumbnails/user-1/avatar.png";

beforeEach(() => {
  vi.clearAllMocks();
  fake.requireUser.mockResolvedValue({ id: "user-1", email: "ada@example.com", name: "Ada", role: "user" });
  fake.allow.mockResolvedValue(true);
  fake.uploadThumbnail.mockResolvedValue(PNG_URL);
  fake.prisma.profile.upsert.mockImplementation(
    async (arg: { update?: Record<string, unknown>; create?: Record<string, unknown> }) => ({
      displayName:
        (arg.update?.displayName as string | undefined) ??
        (arg.create?.displayName as string | undefined) ??
        "",
      avatarUrl:
        (arg.update?.avatarUrl as string | undefined) ??
        (arg.create?.avatarUrl as string | null | undefined) ??
        null,
    }),
  );
});

describe("updateProfile server action", () => {
  it("uploads the avatar, then upserts name and cache-busted URL by trusted id", async () => {
    const result = await updateProfile({ displayName: "  Ada Lovelace  ", avatarDataUrl: PNG_DATA_URL });

    expect(fake.requireUser).toHaveBeenCalledTimes(1);
    expect(fake.allow).toHaveBeenCalledWith("profile:user-1", 10, 60);
    expect(fake.uploadThumbnail).toHaveBeenCalledWith("user-1", "avatar", PNG_DATA_URL);

    const upsert = fake.prisma.profile.upsert.mock.calls[0]?.[0] as {
      where: { id: string };
      update: { displayName: string; avatarUrl?: string };
      create: { id: string; displayName: string; role: string; avatarUrl?: string | null };
    };
    expect(upsert.where).toEqual({ id: "user-1" });
    expect(upsert.update.displayName).toBe("Ada Lovelace");
    expect(upsert.update.avatarUrl).toMatch(
      /^https:\/\/project\.supabase\.co\/storage\/v1\/object\/public\/thumbnails\/user-1\/avatar\.png\?v=\d+$/,
    );
    expect(upsert.create).toMatchObject({ id: "user-1", displayName: "Ada Lovelace", role: "customer" });

    expect(result).toEqual({
      ok: true,
      profile: { displayName: "Ada Lovelace", avatarUrl: upsert.update.avatarUrl },
    });
  });

  it("saves a name-only edit without touching Storage or clearing the avatar", async () => {
    fake.prisma.profile.upsert.mockResolvedValueOnce({
      displayName: "Ada",
      avatarUrl: "https://cdn/old-avatar.png",
    });

    const result = await updateProfile({ displayName: "Ada" });

    expect(fake.uploadThumbnail).not.toHaveBeenCalled();
    const upsert = fake.prisma.profile.upsert.mock.calls[0]?.[0] as { update: Record<string, unknown> };
    expect(upsert.update).toEqual({ displayName: "Ada" });
    expect(result).toEqual({
      ok: true,
      profile: { displayName: "Ada", avatarUrl: "https://cdn/old-avatar.png" },
    });
  });

  it("rejects an invalid display name before rate limiting or writing", async () => {
    const result = await updateProfile({ displayName: "A" });

    expect(result.ok).toBe(false);
    expect(fake.allow).not.toHaveBeenCalled();
    expect(fake.prisma.profile.upsert).not.toHaveBeenCalled();
  });

  it("rejects an oversized avatar server-side without writing", async () => {
    // ~1.05 MB decoded — above the 1 MB decoded cap even though the string is valid base64.
    const oversized = `data:image/png;base64,${"A".repeat(1_400_000)}`;
    const result = await updateProfile({ displayName: "Ada", avatarDataUrl: oversized });

    expect(result.ok).toBe(false);
    expect(fake.uploadThumbnail).not.toHaveBeenCalled();
    expect(fake.prisma.profile.upsert).not.toHaveBeenCalled();
  });

  it("rejects SVG and other non-raster data URLs", async () => {
    const svg = `data:image/svg+xml;base64,${Buffer.from("<svg/>").toString("base64")}`;
    const result = await updateProfile({ displayName: "Ada", avatarDataUrl: svg });

    expect(result).toEqual({ ok: false, error: "Upload failed: PNG, JPG or WebP images only." });
    expect(fake.prisma.profile.upsert).not.toHaveBeenCalled();
  });

  it("still saves the name when the avatar upload fails", async () => {
    fake.uploadThumbnail.mockResolvedValueOnce(null);
    fake.prisma.profile.upsert.mockResolvedValueOnce({ displayName: "Ada", avatarUrl: null });

    const result = await updateProfile({ displayName: "Ada", avatarDataUrl: PNG_DATA_URL });

    expect(result).toEqual({
      ok: true,
      profile: { displayName: "Ada", avatarUrl: null },
      warning: "Name saved; photo upload failed — try a smaller PNG/JPG.",
    });
    const upsert = fake.prisma.profile.upsert.mock.calls[0]?.[0] as {
      update: Record<string, unknown>;
      create: Record<string, unknown>;
    };
    expect(upsert.update).toEqual({ displayName: "Ada" });
    expect(upsert.create.avatarUrl).toBeNull();
  });

  it("refuses an unauthenticated caller", async () => {
    fake.requireUser.mockRejectedValueOnce(new Error("UNAUTHORIZED"));
    const result = await updateProfile({ displayName: "Ada" });

    expect(result).toEqual({ ok: false, error: "Your session expired. Sign in again to save." });
    expect(fake.allow).not.toHaveBeenCalled();
    expect(fake.prisma.profile.upsert).not.toHaveBeenCalled();
  });

  it("returns a rate-limit error and stops before upload or write", async () => {
    fake.allow.mockResolvedValueOnce(false);
    const result = await updateProfile({ displayName: "Ada", avatarDataUrl: PNG_DATA_URL });

    expect(result.ok).toBe(false);
    expect(fake.uploadThumbnail).not.toHaveBeenCalled();
    expect(fake.prisma.profile.upsert).not.toHaveBeenCalled();
  });
});
