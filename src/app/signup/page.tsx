import type { Metadata } from "next";

import { AuthScreen } from "@/components/auth/auth-screen";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create a Vend3D account to keep your designs and orders.",
};

type SearchParams = Promise<{ next?: string }>;

/**
 * `/signup` — the same split layout as `/login`, with the sign-up field set
 * (name + confirm password). Shares the stage, the form and the `?next=`
 * contract so the two pages cannot drift.
 */
export default async function SignUpPage({ searchParams }: { searchParams: SearchParams }) {
  const { next } = await searchParams;
  // Sanitised here as well as in the form's success handler: the page can be
  // linked directly with an attacker-supplied `next`.
  const target = next && next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : "/account";

  return <AuthScreen mode="signup" next={target} />;
}
