/** Uncached liveness probe for offline recovery — no auth, no DB, no body. */
export const dynamic = "force-dynamic";

export function GET() {
  return new Response("ok", {
    status: 200,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
