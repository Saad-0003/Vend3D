import { PrismaClient } from "@prisma/client";

import { runtimeDatabaseUrl } from "@/lib/db-url";

/**
 * Server-only Prisma singleton. The service connection bypasses RLS, which is
 * why every caller must check ownership in code before touching user rows.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

let prismaClient: PrismaClient | undefined;

function getPrismaClient(): PrismaClient {
  if (globalForPrisma.prisma) return globalForPrisma.prisma;
  if (prismaClient) return prismaClient;
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required to use Prisma.");
  }

  prismaClient = new PrismaClient({
    datasources: { db: { url: runtimeDatabaseUrl(process.env.DATABASE_URL) } },
  });
  if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prismaClient;
  return prismaClient;
}

export const prisma = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = getPrismaClient();
    const value = Reflect.get(client, property, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
