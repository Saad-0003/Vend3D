import { describe, expect, it } from "vitest";

import { hashPassword, verifyPassword } from "@/lib/auth/password";

describe("demo auth password hashing", () => {
  it("stores a salted hash, never the raw password", async () => {
    const hash = await hashPassword("supersecret1");
    expect(hash).toMatch(/^[0-9a-f]{32}:[0-9a-f]{64}$/);
    expect(hash).not.toContain("supersecret1");
  });

  it("uses a fresh salt for each account", async () => {
    const first = await hashPassword("supersecret1");
    const second = await hashPassword("supersecret1");
    expect(first).not.toBe(second);
  });

  it("verifies the right password and rejects a wrong one", async () => {
    const hash = await hashPassword("supersecret1");
    expect(await verifyPassword("supersecret1", hash)).toBe(true);
    expect(await verifyPassword("supersecret2", hash)).toBe(false);
    expect(await verifyPassword("supersecret1", undefined)).toBe(false);
  });
});
