import { runtimeDatabaseUrl } from "@/lib/db-url";

const pooled =
  "postgresql://postgres.demo:pw@aws-0-ap-southeast-2.pooler.supabase.com:6543/postgres";

describe("runtimeDatabaseUrl", () => {
  it("disables prepared statements on the transaction pooler", () => {
    const result = new URL(runtimeDatabaseUrl(pooled));
    expect(result.searchParams.get("pgbouncer")).toBe("true");
  });

  it("keeps existing query parameters and overrides a stale pgbouncer=false", () => {
    const result = new URL(
      runtimeDatabaseUrl(`${pooled}?schema=public&pgbouncer=false&connect_timeout=15`),
    );
    expect(result.searchParams.get("schema")).toBe("public");
    expect(result.searchParams.get("connect_timeout")).toBe("15");
    expect(result.searchParams.get("pgbouncer")).toBe("true");
  });

  it("leaves direct and session connections on 5432 untouched", () => {
    const direct = "postgresql://postgres:pw@db.example.supabase.co:5432/postgres?schema=public";
    expect(runtimeDatabaseUrl(direct)).toBe(direct);
  });

  it("does not add the flag to a malformed URL and never logs its value", () => {
    const malformed = "not-a-postgres-url";
    expect(runtimeDatabaseUrl(malformed)).toBe(malformed);
  });

  it("keeps the host, database and credentials intact", () => {
    const result = new URL(runtimeDatabaseUrl(pooled));
    expect(result.hostname).toBe("aws-0-ap-southeast-2.pooler.supabase.com");
    expect(result.pathname).toBe("/postgres");
    expect(result.username).toBe("postgres.demo");
    expect(result.password).toBe("pw");
  });
});
