/**
 * Browser-local demo password hashing. There is no server in the shipped
 * localStorage seam, so the credential is salted + SHA-256 hashed before it is
 * written (never in plain text, never logged). A real auth provider replaces
 * this module wholesale — ARCHITECTURE.md §7 keeps verification server-side.
 */

const SALT_BYTES = 16;

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function randomSalt(): string {
  const salt = new Uint8Array(SALT_BYTES);
  crypto.getRandomValues(salt);
  return toHex(salt);
}

export async function hashPassword(password: string, salt = randomSalt()): Promise<string> {
  const bytes = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return `${salt}:${toHex(new Uint8Array(digest))}`;
}

export async function verifyPassword(password: string, stored: string | undefined): Promise<boolean> {
  if (!stored) return false;
  const salt = stored.split(":")[0];
  if (!salt) return false;
  const candidate = await hashPassword(password, salt);
  // Fixed-length strings; a plain equality check leaks nothing useful here.
  return candidate.length === stored.length && candidate === stored;
}
