/**
 * Idempotent SQL application through the direct Postgres connection.
 * Used when `prisma migrate dev` cannot reach the DB from this network:
 * generated migration SQL + RLS + storage policies are applied statement by
 * statement, with retries and duplicate-error tolerance.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const root = path.resolve(".");
const files = [
  "prisma/migrations/20261126000000_init/migration.sql",
  "prisma/sql/rls.sql",
  "prisma/sql/storage.sql",
];
function redact(message) {
  return String(message).replace(/(?:postgres(?:ql)?):\/\/[^\s"'`,)]+/gi, "<redacted>");
}

async function attempt() {
  const prisma = new PrismaClient({ datasources: { db: { url: process.env.DIRECT_URL } } });
  try {
    for (const file of files) {
      const sql = readFileSync(path.join(root, file), "utf8");
      const statements = sql
        .split(/;\s*(?:\r?\n|$)/)
        .map((s) => s.replace(/^\s*--.*(?:\r?\n|$)/gm, "").trim())
        .filter(Boolean);
      for (const [index, statement] of statements.entries()) {
        try {
          await prisma.$executeRawUnsafe(statement);
        } catch (error) {
          const sqlCode = error?.code ?? error?.meta?.code ?? "";
          const duplicate =
            ["42P07", "42710", "42701", "42P16"].includes(sqlCode) ||
            /Code: `(?:42710|42P07|42701|42P16)`/.test(error?.message ?? "");
          if (duplicate) continue;
          throw new Error(`${file} statement ${index + 1}/${statements.length}: ${redact(error?.message ?? error)} [${statement.slice(0, 80)}]`);
        }
      }
      console.log(`${file}: applied (${statements.length} statements)`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

for (let i = 1; i <= 8; i++) {
  try {
    await attempt();
    break;
  } catch (error) {
    if (i === 8) {
      console.error("Migration failed:", redact(error?.message ?? error));
      process.exitCode = 1;
    } else {
      await new Promise((resolve) => setTimeout(resolve, 1500 * i));
    }
  }
}
