import { z } from "zod";
import { getSupabaseAdmin } from "@/server/supabase-admin";

const png = z.instanceof(Buffer).refine((data) => {
  if (data.length < 45 || data.length > 2 * 1024 * 1024 ||
    data.subarray(0, 16).toString("hex") !== "89504e470d0a1a0a0000000d49484452" ||
    data.subarray(-12).toString("hex") !== "0000000049454e44ae426082") return false;
  return [16, 20].every((offset) => data.readUInt32BE(offset) > 0 && data.readUInt32BE(offset) <= 2048);
});

export async function storeArtwork(owner: string, bytes: Buffer) {
  if (!png.safeParse(bytes).success) return null;
  const id = crypto.randomUUID();
  const { error } = await getSupabaseAdmin().storage.from("uploads")
    .upload(`${owner}/${id}.png`, bytes, { contentType: "image/png", upsert: false });
  return error ? null : id;
}

export async function artworkUrl(owner: string, id: string) {
  if (!z.string().uuid().safeParse(id).success) return null;
  const { data, error } = await getSupabaseAdmin().storage.from("uploads")
    .createSignedUrl(`${owner}/${id}.png`, 120);
  return error ? null : data?.signedUrl ?? null;
}
