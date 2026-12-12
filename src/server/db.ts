import { PrismaClient } from "@prisma/client";

/**
 * Server-only Prisma singleton. The service connection bypasses RLS, which is
 * why every caller must check ownership in code before touching user rows.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: { db: { url: process.env.DATABASE_URL } },
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
