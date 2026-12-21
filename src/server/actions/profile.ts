"use server";

import { z } from "zod";

import { nameSchema, type ProfileUpdateInput, type ProfileUpdateResult } from "@/lib/auth/schemas";
import { requireUser } from "@/server/auth";
import { prisma } from "@/server/db";
import { allow, LIMITS } from "@/server/rate-limit";
import { decodeDataUrl, uploadThumbnail } from "@/server/supabase-admin";

/**
 * Profile edits for `/account` (display name + avatar).
 *
 * Writes go through Prisma under the service role because `Profile` has only a
 * SELECT policy; the row id therefore always comes from `requireUser()`, never
 * from the client. Avatars reuse the public `thumbnails` bucket under a fixed
 * `{userId}/avatar.png` path — public read by design, no private data in it.
 */

/** Decoded PNG/JPG/WebP cap; the client rasterises to a 512×512 PNG well below it. */
const AVATAR_MAX_BYTES = 1024 * 1024;
const AVATAR_DATA_URL_MAX_CHARS = 1_500_000;
const AVATAR_PREFIX = /^data:image\/(?:png|jpe?g|webp);base64,/;

const avatarFieldSchema = z.string().max(AVATAR_DATA_URL_MAX_CHARS);

export async function updateProfile(input: ProfileUpdateInput): Promise<ProfileUpdateResult> {
  let userId: string;
  try {
    userId = (await requireUser()).id;
  } catch {
    return { ok: false, error: "Your session expired. Sign in again to save." };
  }

  const payload = (input ?? {}) as Partial<ProfileUpdateInput>;
  const nameParsed = nameSchema.safeParse(payload.displayName);
  if (!nameParsed.success) {
    return { ok: false, error: "Enter a display name between 2 and 80 characters." };
  }

  const avatarParsed =
    payload.avatarDataUrl === undefined ? null : avatarFieldSchema.safeParse(payload.avatarDataUrl);
  if (avatarParsed && !avatarParsed.success) {
    return { ok: false, error: "Upload failed: the photo is too large — try a smaller image." };
  }

  let avatarDataUrl: string | undefined;
  if (avatarParsed?.success) {
    if (!AVATAR_PREFIX.test(avatarParsed.data)) {
      return { ok: false, error: "Upload failed: PNG, JPG or WebP images only." };
    }
    const decoded = decodeDataUrl(avatarParsed.data);
    if (!decoded || decoded.bytes.length > AVATAR_MAX_BYTES) {
      return { ok: false, error: "Upload failed: keep the photo under 1 MB after resizing." };
    }
    avatarDataUrl = avatarParsed.data;
  }

  if (!(await allow(`profile:${userId}`, LIMITS.profileUpdate.max, LIMITS.profileUpdate.window))) {
    return { ok: false, error: "Too many profile updates. Try again in a minute." };
  }

  // Upload before the DB write: never hold a transaction open across Storage.
  // The `?v=` stamp busts the public CDN cache when the fixed object is replaced.
  let uploadedUrl: string | undefined;
  let warning: string | undefined;
  if (avatarDataUrl) {
    const url = await uploadThumbnail(userId, "avatar", avatarDataUrl);
    if (url) {
      uploadedUrl = `${url}?v=${Date.now()}`;
    } else {
      // An image problem must not lose a valid name edit.
      warning = "Name saved; photo upload failed — try a smaller PNG/JPG.";
    }
  }

  try {
    const row = await prisma.profile.upsert({
      where: { id: userId },
      update: uploadedUrl
        ? { displayName: nameParsed.data, avatarUrl: uploadedUrl }
        : { displayName: nameParsed.data },
      create: {
        id: userId,
        displayName: nameParsed.data,
        avatarUrl: uploadedUrl ?? null,
        role: "customer",
      },
    });
    return {
      ok: true,
      profile: { displayName: row.displayName, avatarUrl: row.avatarUrl },
      ...(warning ? { warning } : {}),
    };
  } catch {
    return { ok: false, error: "We couldn't save your profile. Try again." };
  }
}
