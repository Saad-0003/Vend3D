/**
 * Trusted auth helpers for server actions (plan.md Phase 3). The Supabase
 * session cookie is verified on every call; the role comes from `Profile`, not
 * from any client flag. RLS is a second line of defence, never the guard.
 */
import type { AuthUser } from "@/lib/auth/schemas";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { prisma } from "@/server/db";

export async function getSessionUser(): Promise<AuthUser | null> {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;

  const profile = await prisma.profile.findUnique({
    where: { id: user.id },
    select: { role: true, displayName: true, avatarUrl: true },
  });

  return {
    id: user.id,
    email: user.email ?? "",
    name:
      profile?.displayName ||
      (typeof user.user_metadata?.display_name === "string" && user.user_metadata.display_name.trim()) ||
      user.email?.split("@")[0] ||
      "there",
    role: profile?.role === "admin" ? "admin" : "user",
    avatarUrl: profile?.avatarUrl ?? undefined,
  };
}

export async function requireUser(): Promise<AuthUser> {
  const user = await getSessionUser();
  if (!user) throw new Error("UNAUTHORIZED");
  return user;
}

export async function requireAdmin(): Promise<AuthUser> {
  const user = await requireUser();
  if (user.role !== "admin") throw new Error("FORBIDDEN");
  return user;
}
