import { NextRequest } from "next/server";
import { expect, it, vi } from "vitest";
import { updateSession } from "@/lib/supabase/middleware";

const current = vi.hoisted(() => ({ signedIn: false, role: "user" }));
vi.mock("@supabase/ssr", () => ({
  createServerClient: (_url: unknown, _key: unknown, options: {
    cookies: { getAll: () => unknown; setAll: (items: { name: string; value: string }[], headers: Record<string, string>) => void };
  }) => ({
    auth: {
      getUser: async () => {
        options.cookies.getAll();
        options.cookies.setAll([{ name: "test-cookie", value: "sample" }], { "Cache-Control": "no-store" });
        return { data: { user: current.signedIn ? { id: "sample" } : null } };
      },
    },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { role: current.role } }) }) }) }),
  }),
}));

it("propagates refreshed cookies while enforcing owner and admin routes", async () => {
  const request = () => new NextRequest("https://example.test/admin/products");
  const guest = await updateSession(request());
  expect(guest.headers.get("location")).toContain("/login");
  expect(guest.cookies.get("test-cookie")?.value).toBe("sample");
  current.signedIn = true;
  const customer = await updateSession(request());
  expect(customer.headers.get("location")).toBeTruthy();
  current.role = "admin";
  const admin = await updateSession(request());
  expect(admin.headers.get("location")).toBeNull();
  expect(admin.headers.get("cache-control")).toBe("no-store");
});
