import "server-only";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { Prisma, PrismaClient } from "@/generated/prisma/client";

// Reuse one client across dev hot reloads so we don't exhaust MySQL connections. After `prisma generate` (a new
// migration) the kept client is out of date and rejects the new columns, so every query on a changed model would
// fail until the dev server restarts: it is kept with a fingerprint of the schema's columns and replaced when that
// changes. Not `instanceof PrismaClient`: Next loads this file in several server bundles, each with its own copy of
// the class, and they would keep replacing each other's client. The old one is left to idle, not disconnected: a
// bundle that has not reloaded yet may still be using it.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient; prismaSchema?: string };

const schema = JSON.stringify(Object.entries(Prisma).filter(([name]) => name.endsWith("ScalarFieldEnum")));

export const db =
  globalForPrisma.prisma && globalForPrisma.prismaSchema === schema
    ? globalForPrisma.prisma
    : new PrismaClient({ adapter: new PrismaMariaDb(process.env.DATABASE_URL!) });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
  globalForPrisma.prismaSchema = schema;
}
