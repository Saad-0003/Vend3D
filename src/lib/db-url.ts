/**
 * Supabase's transaction pooler (port 6543) is PgBouncer/Supavisor in
 * transaction mode. It does not support named prepared statements, so Prisma's
 * cached statement names stop existing on the next server connection and every
 * query fails with Postgres 26000 ("prepared statement s5 does not exist").
 * `pgbouncer=true` tells Prisma not to use them. Direct/session connections
 * (port 5432) support prepared statements and are left untouched.
 */
export function runtimeDatabaseUrl(raw: string): string {
  try {
    const url = new URL(raw);
    if (url.port !== "6543") return raw;
    url.searchParams.set("pgbouncer", "true");
    return url.toString();
  } catch {
    // Logging the raw value could leak the password (AGENTS.md §0). Callers
    // keep the original string and let Prisma produce its own named error.
    return raw;
  }
}
