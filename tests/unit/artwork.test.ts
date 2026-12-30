import { expect, it, vi } from "vitest";
import { storeArtwork, artworkUrl } from "@/server/artwork";

const upload = vi.fn().mockResolvedValue({ error: null });
const sign = vi.fn().mockResolvedValue({ data: { signedUrl: "private" } });
vi.mock("@/server/supabase-admin", () => ({
  getSupabaseAdmin: () => ({ storage: { from: () => ({ upload, createSignedUrl: sign }) } }),
}));

it("issues distinct private paths and reads only underneath the authenticated owner", async () => {
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
  const first = await storeArtwork("one", png);
  const second = await storeArtwork("one", png);
  expect(first).toBeTruthy();
  expect(first).not.toBe(second);
  expect(upload).toHaveBeenCalledWith(`one/${first}.png`, png, { contentType: "image/png", upsert: false });
  await artworkUrl("two", first!);
  expect(sign).toHaveBeenCalledWith(`two/${first}.png`, 120);
  expect(await artworkUrl("one", "../two")).toBeNull();
  expect(await storeArtwork("one", Buffer.from("<svg/>"))).toBeNull();
  png.writeUInt32BE(2049, 16);
  expect(await storeArtwork("one", png)).toBeNull();
  expect(await storeArtwork("one", Buffer.alloc(2097153))).toBeNull();
});
