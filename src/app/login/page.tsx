import type { Metadata } from "next";

import { AuthScreen } from "@/components/auth/auth-screen";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to Vend3D to keep your designs and orders.",
};

type SearchParams = Promise<{ next?: string }>;

/**
 * `/login` — split layout (plan.md Phase 3). Left half: a dark stage with the
 * morphing product and the landing line. Right half: the form card.
 *
 * The form is the client island; this page stays a server component and carries
 * the `?next=` value through to sign-up so the round trip survives the hop.
 */
export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const { next } = await searchParams;
  // Sanitised here as well as in the form's success handler: the page can be
  // linked directly with an attacker-supplied `next`.
  const target = next && next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : "/account";

  return <AuthScreen mode="signin" next={target} />;
}
