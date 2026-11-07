import "server-only";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma/client";

// Reuse one client across dev hot reloads so we don't exhaust MySQL connections.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({ adapter: new PrismaMariaDb(process.env.DATABASE_URL!) });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
