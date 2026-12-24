import { NextResponse } from "next/server";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";
import { getGlobalSettings, mapPlanRow, mapUserRow } from "@/lib/db/helpers";
import { getSiteMediaSlotMap } from "@/lib/db/media-helpers";
import { getSession } from "@/lib/security";

export async function GET() {
  const [session, settings, siteSlots] = await Promise.all([
    getSession(),
    getGlobalSettings(),
    getSiteMediaSlotMap(),
  ]);
  if (!session) {
    return NextResponse.json({ user: null, settings, siteSlots });
  }

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const row = await prisma.user.findUnique({ where: { id: session.userId } });
    if (!row) {
      return NextResponse.json({ user: null, settings, siteSlots });
    }
    const user = mapUserRow(row);
    const [pRow, tenant, freelanceRows] = await Promise.all([
      user.subscriptionPlanId
        ? prisma.subscriptionPlan.findUnique({ where: { id: user.subscriptionPlanId } })
        : Promise.resolve(null),
      user.tenantId
        ? prisma.tenant.findUnique({
            where: { id: user.tenantId },
            select: { id: true, slug: true, name: true, gstin: true, phone: true, address: true },
          })
        : Promise.resolve(null),
      prisma.freelanceService.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return NextResponse.json({
      user,
      plan: pRow ? mapPlanRow(pRow) : null,
      tenant,
      freelanceServices: freelanceRows.map((f) => ({
        id: f.id,
        title: f.title,
        category: f.category,
        description: f.description,
        rateText: f.rateText,
        contactPhone: f.contactPhone,
        status: f.status,
      })),
      settings,
      siteSlots,
    });
  }

  const db = getSqliteDb();
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(session.userId);
  if (!row) {
    return NextResponse.json({ user: null, settings, siteSlots });
  }
  const user = mapUserRow(row);
  let plan = null;
  if (user.subscriptionPlanId) {
    const pRow = db
      .prepare("SELECT * FROM subscription_plans WHERE id = ?")
      .get(user.subscriptionPlanId);
    if (pRow) plan = mapPlanRow(pRow);
  }
  const tenant = user.tenantId
    ? db.prepare("SELECT id, slug, name, gstin, phone, address FROM tenants WHERE id = ?").get(user.tenantId)
    : null;
  const myFreelance = db
    .prepare("SELECT * FROM freelance_services WHERE user_id = ? ORDER BY created_at DESC")
    .all(user.id)
    .map((f) => ({
      id: String(f.id),
      title: String(f.title),
      category: String(f.category),
      description: String(f.description),
      rateText: String(f.rate_text),
      contactPhone: String(f.contact_phone),
      status: String(f.status),
    }));

  return NextResponse.json({ user, plan, tenant, freelanceServices: myFreelance, settings, siteSlots });
}
