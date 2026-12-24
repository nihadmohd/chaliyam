import { NextResponse } from "next/server";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    if (isPostgresEnabled()) {
      const prisma = await getPrisma();
      const directoryCount = await prisma.directoryListing.count({ where: { status: "approved" } });
      return NextResponse.json({
        ok: true,
        backend: "postgresql",
        directoryCount,
        timestamp: new Date().toISOString(),
      });
    }

    const db = getSqliteDb();
    const row = db
      .prepare("SELECT COUNT(*) as c FROM directory_listings WHERE status = 'approved'")
      .get();
    return NextResponse.json({
      ok: true,
      backend: "sqlite",
      directoryCount: Number(row?.c ?? 0),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        backend: isPostgresEnabled() ? "postgresql" : "sqlite",
        error: err instanceof Error ? err.message : "Database health check failed",
      },
      { status: 500 }
    );
  }
}
