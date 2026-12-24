import { PrismaClient } from "@prisma/client";
import { seedPostgresDatabase } from "./seed-postgres";

declare global {
  var __chaliyamPrisma: PrismaClient | undefined;
  var __chaliyamPgBootstrapped: boolean | undefined;
  var __chaliyamPgBootstrapPromise: Promise<void> | undefined;
}

/**
 * Returns true when DATABASE_URL is configured (Neon / PostgreSQL mode).
 * When blank/unset, the platform automatically runs on local ./data/chaliyam.db via node:sqlite.
 */
export function isPostgresEnabled(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && !url.startsWith("file:"));
}

export function getRawPrisma(): PrismaClient {
  if (!globalThis.__chaliyamPrisma) {
    globalThis.__chaliyamPrisma = new PrismaClient({
      log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    });
  }
  return globalThis.__chaliyamPrisma;
}

/**
 * Ensures PostgreSQL is connected and automatically bootstrapped on first request
 * (even if only `prisma db push` ran without `npm run db:seed`).
 */
export async function getPrisma(): Promise<PrismaClient> {
  const prisma = getRawPrisma();
  if (globalThis.__chaliyamPgBootstrapped) {
    return prisma;
  }

  if (!globalThis.__chaliyamPgBootstrapPromise) {
    globalThis.__chaliyamPgBootstrapPromise = (async () => {
      const [settings, slotCount, logoAsset] = await Promise.all([
        prisma.globalSetting.findUnique({ where: { id: "singleton" }, select: { id: true } }),
        prisma.siteMediaSlot.count(),
        prisma.mediaAsset.findUnique({ where: { id: "media_builtin_logo" }, select: { id: true } }),
      ]);

      if (!settings || slotCount === 0 || !logoAsset) {
        await seedPostgresDatabase(prisma, { skipIfSeeded: Boolean(settings) });
      }
      globalThis.__chaliyamPgBootstrapped = true;
    })().catch((err) => {
      // Allow subsequent requests to retry if cold-start check failed
      globalThis.__chaliyamPgBootstrapPromise = undefined;
      throw err;
    });
  }

  await globalThis.__chaliyamPgBootstrapPromise;
  return prisma;
}
