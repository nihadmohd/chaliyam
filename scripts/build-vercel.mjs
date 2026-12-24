import { execSync } from "node:child_process";

function run(cmd) {
  console.log(`> ${cmd}`);
  execSync(cmd, {
    stdio: "inherit",
    env: {
      ...process.env,
      PRISMA_HIDE_UPDATE_MESSAGE: "1",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  });
}

run("npx prisma generate");

const dbUrl = (process.env.DATABASE_URL || "").trim().replace(/^["']|["']$/g, "");
if (dbUrl && !dbUrl.startsWith("file:")) {
  console.log("Detected DATABASE_URL — syncing Prisma schema to PostgreSQL...");
  run("npx prisma db push --skip-generate");
} else {
  console.log("DATABASE_URL not set at build time — skipping prisma db push.");
}

run("npx next build");
