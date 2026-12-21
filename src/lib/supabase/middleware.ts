import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Session refresh + route guards (plan.md Phase 3). Runs in Edge middleware:
 * Supabase's anon client with the request's cookies verifies/refresh the token;
 * the admin role is read with the user's own session through RLS, never a
 * client flag. No service key is available here by design.
 */
export const PROTECTED_PREFIXES = ["/account", "/cart", "/checkout", "/orders", "/designs", "/admin"] as const;

export function isProtected(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function isAdminRoute(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export function loginRedirect(request: NextRequest): NextResponse {
  const target = `${request.nextUrl.pathname}${request.nextUrl.search}`;
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = `?next=${encodeURIComponent(target)}`;
  return NextResponse.redirect(url);
}

export function forbiddenRedirect(request: NextRequest): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = "/forbidden";
  url.search = "";
  return NextResponse.redirect(url);
}

function carryCookies(from: NextResponse, to: NextResponse): NextResponse {
  for (const cookie of from.cookies.getAll()) to.cookies.set(cookie.name, cookie.value);
  return to;
}

export async function updateSession(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet, headers) => {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          if (headers) {
            for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
          }
        },
      },
    },
  );

  // Always verify: this is what refreshes an expired access token before the
  // page renders, not just on protected routes.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  if (!user && isProtected(pathname)) {
    return carryCookies(response, loginRedirect(request));
  }

  if (isAdminRoute(pathname) && user) {
    const { data: profile } = await supabase
      .from("Profile")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    if (profile?.role !== "admin") return carryCookies(response, forbiddenRedirect(request));
  }

  return response;
}
