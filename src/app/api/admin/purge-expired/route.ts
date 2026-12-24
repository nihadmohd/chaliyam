import { NextResponse } from "next/server";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";
import { logAudit } from "@/lib/db/helpers";
import { getSession, isAdminRole } from "@/lib/security";

export async function POST() {
  const session = await getSession();
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  let usersDeleted = 0;
  let dirDeleted = 0;
  let mktDeleted = 0;
  let jobsDeleted = 0;

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const nowDate = new Date();
    const [uRes, dRes, mRes, jRes] = await Promise.all([
      prisma.user.deleteMany({ where: { status: "pending_review", autoDeleteAt: { lt: nowDate } } }),
      prisma.directoryListing.deleteMany({ where: { status: "pending_review", autoDeleteAt: { lt: nowDate } } }),
      prisma.marketplaceItem.deleteMany({ where: { status: "pending_review", autoDeleteAt: { lt: nowDate } } }),
      prisma.jobListing.deleteMany({ where: { status: "pending_review", autoDeleteAt: { lt: nowDate } } }),
    ]);
    usersDeleted = uRes.count;
    dirDeleted = dRes.count;
    mktDeleted = mRes.count;
    jobsDeleted = jRes.count;
  } else {
    const db = getSqliteDb();
    const now = new Date().toISOString();
    usersDeleted = db
      .prepare("DELETE FROM users WHERE status = 'pending_review' AND auto_delete_at IS NOT NULL AND auto_delete_at < ?")
      .run(now).changes;
    dirDeleted = db
      .prepare("DELETE FROM directory_listings WHERE status = 'pending_review' AND auto_delete_at IS NOT NULL AND auto_delete_at < ?")
      .run(now).changes;
    mktDeleted = db
      .prepare("DELETE FROM marketplace_items WHERE status = 'pending_review' AND auto_delete_at IS NOT NULL AND auto_delete_at < ?")
      .run(now).changes;
    jobsDeleted = db
      .prepare("DELETE FROM job_listings WHERE status = 'pending_review' AND auto_delete_at IS NOT NULL AND auto_delete_at < ?")
      .run(now).changes;
  }

  const total = usersDeleted + dirDeleted + mktDeleted + jobsDeleted;
  await logAudit({
    actorId: session.userId,
    actorEmail: session.email,
    action: "PURGE_EXPIRED_PENDING",
    targetType: "system",
    details: { usersDeleted, dirDeleted, mktDeleted, jobsDeleted, total },
  });
  return NextResponse.json({ ok: true, deleted: { usersDeleted, dirDeleted, mktDeleted, jobsDeleted, total } });
}
