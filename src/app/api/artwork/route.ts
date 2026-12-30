import { z } from "zod";
import { requireUser } from "@/server/auth";
import { allow } from "@/server/rate-limit";
import { artworkUrl, storeArtwork } from "@/server/artwork";

const length = z.coerce.number().int().min(45).max(2 * 1024 * 1024);
export async function POST(request: Request) {
  const user = await requireUser().catch(() => null);
  if (!user) return new Response(null, { status: 401 });
  if (request.headers.get("content-type") !== "image/png" ||
      request.headers.get("x-vend3d-owner") !== user.id ||
      !length.safeParse(request.headers.get("content-length")).success) {
    return new Response(null, { status: 400 });
  }
  if (!await allow(`upload:${user.id}`, 10, 60)) {
    return new Response(null, { status: 429, headers: { "Retry-After": "60" } });
  }
  const id = await storeArtwork(user.id, Buffer.from(await request.arrayBuffer()));
  return id ? Response.json({ id }) : new Response(null, { status: 422 });
}

export async function GET(request: Request) {
  const user = await requireUser().catch(() => null);
  if (!user) return new Response(null, { status: 401 });
  const id = z.string().uuid().safeParse(new URL(request.url).searchParams.get("id"));
  if (!id.success) return new Response(null, { status: 400 });
  const url = await artworkUrl(user.id, id.data);
  return url ? Response.json({ url }, { headers: { "Cache-Control": "private, no-store" } })
    : new Response(null, { status: 404 });
}
