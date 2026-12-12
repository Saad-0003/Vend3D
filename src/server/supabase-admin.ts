import { createClient } from "@supabase/supabase-js";

/**
 * Server-only service-role client. Used exclusively for Storage writes under a
 * verified userId; no RLS, so every path is built from the trusted session id.
 */
let admin: ReturnType<typeof createClient> | null = null;

export function getSupabaseAdmin() {
  if (!admin) {
    admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
  }
  return admin;
}

/** Data URLs from the canvas: decode to bytes without ever trusting the prefix blindly. */
const THUMBNAILS = "thumbnails";
const MODELS = "models";

export async function uploadModel(userId: string, slug: string, dataUrl: string): Promise<string | null> {
  const match = /^data:(model\/(?:gltf-binary|gltf\+json)|application\/octet-stream);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match) return null;
  const binary = atob(match[2]!);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const path = `${userId}/${slug}.glb`;
  const { error } = await getSupabaseAdmin().storage.from(MODELS).upload(path, bytes, {
    contentType: match[1]!,
    upsert: true,
  });
  if (error) return null;
  return getSupabaseAdmin().storage.from(MODELS).getPublicUrl(path).data.publicUrl;
}

export async function uploadThumbnail(
  userId: string,
  key: string,
  dataUrl: string,
): Promise<string | null> {
  const decoded = decodeDataUrl(dataUrl);
  if (!decoded) return null;
  const path = `${userId}/${key}.png`;
  const { error } = await getSupabaseAdmin()
    .storage.from(THUMBNAILS)
    .upload(path, decoded.bytes, { contentType: decoded.contentType, upsert: true });
  if (error) return null;
  return getSupabaseAdmin().storage.from(THUMBNAILS).getPublicUrl(path).data.publicUrl;
}

export function publicThumbnail(userId: string, key: string): string {
  return getSupabaseAdmin().storage.from(THUMBNAILS).getPublicUrl(`${userId}/${key}.png`).data.publicUrl;
}

export async function removeThumbnail(userId: string, key: string): Promise<void> {
  await getSupabaseAdmin().storage.from(THUMBNAILS).remove([`${userId}/${key}.png`]);
}

export function decodeDataUrl(dataUrl: string): { bytes: Uint8Array; contentType: string } | null {
  const match = /^data:(image\/(?:png|jpe?g|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match) return null;
  const binary = atob(match[2]!);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return { bytes, contentType: match[1]! };
}
