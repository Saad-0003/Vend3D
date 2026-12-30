import { afterEach, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/artwork/route";
const mocks = vi.hoisted(() => ({
  user: vi.fn(), store: vi.fn(), read: vi.fn(), allow: vi.fn(),
}));
vi.mock("@/server/auth", () => ({ requireUser: mocks.user }));
vi.mock("@/server/artwork", () => ({ storeArtwork: mocks.store, artworkUrl: mocks.read }));
vi.mock("@/server/rate-limit", () => ({ allow: mocks.allow }));
afterEach(() => { vi.resetAllMocks(); });

const owner = crypto.randomUUID();
const id = crypto.randomUUID();
function upload(account = owner) {
  return new Request("https://example.test/api/artwork", {
    method: "POST", headers: { "Content-Type": "image/png", "Content-Length": "60", "X-Vend3D-Owner": account },
    body: new Uint8Array(60),
  });
}

it("requires a verified owner before uploading, rate limits writes and returns only an ID", async () => {
  mocks.user.mockRejectedValueOnce(new Error("guest")).mockResolvedValue({ id: owner });
  expect((await POST(upload())).status).toBe(401);
  expect((await POST(upload("other"))).status).toBe(400);
  mocks.allow.mockResolvedValueOnce(false).mockResolvedValue(true);
  const limited = await POST(upload());
  expect(limited.status).toBe(429);
  expect(limited.headers.get("retry-after")).toBe("60");
  expect(mocks.store).not.toHaveBeenCalled();
  mocks.store.mockResolvedValueOnce(null).mockResolvedValue(id);
  expect((await POST(upload())).status).toBe(422);
  expect(await (await POST(upload())).json()).toEqual({ id });
  expect(mocks.store).toHaveBeenCalledWith(owner, expect.any(Buffer));
});

it("never shares signed reads with another account or a cache", async () => {
  mocks.user.mockRejectedValueOnce(new Error("guest")).mockResolvedValue({ id: owner });
  const request = new Request(`https://example.test/api/artwork?id=${id}`);
  expect((await GET(request)).status).toBe(401);
  expect((await GET(new Request("https://example.test/api/artwork?id=bad"))).status).toBe(400);
  expect(mocks.read).not.toHaveBeenCalled();
  expect((await GET(request)).status).toBe(404);
  mocks.read.mockResolvedValue("https://example.test/image");
  const response = await GET(request);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(mocks.read).toHaveBeenCalledWith(owner, id);
});
