import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

/**
 * Request-scoped server client. `setAll` is best-effort here: in a Server
 * Component Next forbids cookie writes, and middleware is the component that
 * actually refreshes tokens. Server Actions get a mutable jar and can write.
 */
export async function getSupabaseServerClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cookiesToSet) => {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Rendered server components cannot write cookies; middleware owns
            // refresh, so a swallowed write here is not a lost session.
          }
        },
      },
    },
  );
}
