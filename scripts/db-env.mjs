/**
 * Loads .env.local silently (values are never printed) before running a node
 * CLI. Prisma's CLI does not read .env.local on its own, and the transaction
 * pooler host drops on some networks, so the direct URL is used for seeding.
 */
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname).slice(1), "..");
for (const line of readFileSync(path.join(root, ".env.local"), "utf8").split(/\r?\n/)) {
  const match = /^([A-Z][A-Z0-9_]*)=(.*)$/.exec(line);
  if (!match) continue;
  const value = match[2].trim().replace(/^["']|["']$/g, "");
  if (value && !process.env[match[1]]) process.env[match[1]] = value;
}
const [script, ...args] = process.argv.slice(2);
// The pooled host drops on this network; the seed's PrismaClient uses direct.
if (process.argv.includes("prisma/seed.ts") && process.env.DIRECT_URL) {
  process.env.DATABASE_URL = process.env.DIRECT_URL;
}
const result = spawnSync(process.execPath, [path.join(root, script), ...args], {
  stdio: "inherit",
  env: process.env,
});
process.exit(result.status ?? 1);
