/**
 * Production PostgreSQL Prisma Seed Script
 * Run with: npm run db:push && npm run db:seed
 */
import { PrismaClient } from "@prisma/client";
import { seedPostgresDatabase } from "../src/lib/db/seed-postgres";

const prisma = new PrismaClient();

async function main() {
  await seedPostgresDatabase(prisma);
  console.log("Seeded Chaliyam PostgreSQL database successfully (including categories, media library & logo slots).");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
