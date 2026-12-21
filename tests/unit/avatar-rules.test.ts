import { describe, expect, it } from "vitest";

import {
  AVATAR_ACCEPTED_TYPES,
  AVATAR_FILE_ERROR,
  AVATAR_MAX_SOURCE_BYTES,
  avatarFileError,
} from "@/lib/account/avatar";

describe("avatarFileError", () => {
  it("accepts PNG, JPG and WebP up to 2 MB", () => {
    for (const type of AVATAR_ACCEPTED_TYPES) {
      expect(avatarFileError({ type, size: 1024 })).toBeNull();
    }
    expect(avatarFileError({ type: "image/png", size: AVATAR_MAX_SOURCE_BYTES })).toBeNull();
  });

  it("rejects SVG and other non-raster types", () => {
    expect(avatarFileError({ type: "image/svg+xml", size: 1024 })).toBe(AVATAR_FILE_ERROR);
    expect(avatarFileError({ type: "image/gif", size: 1024 })).toBe(AVATAR_FILE_ERROR);
    expect(avatarFileError({ type: "application/pdf", size: 1024 })).toBe(AVATAR_FILE_ERROR);
  });

  it("rejects empty and oversized files", () => {
    expect(avatarFileError({ type: "image/png", size: 0 })).toBe(AVATAR_FILE_ERROR);
    expect(avatarFileError({ type: "image/png", size: AVATAR_MAX_SOURCE_BYTES + 1 })).toBe(
      AVATAR_FILE_ERROR,
    );
  });
});
