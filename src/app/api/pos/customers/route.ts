import { NextResponse } from "next/server";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";
import { evaluatePosAccess } from "@/lib/pos/access";
import { getSession } from "@/lib/security";

export async function GET(req: Request) {
  const session = await getSession();
  const access = await evaluatePosAccess(session);
  if (!access.allowed) {
    return NextResponse.json(
      { error: access.message },
      { status: access.reason === "UNAUTHENTICATED" ? 401 : 403 }
    );
  }

  const { searchParams } = new URL(req.url);
  const phone = (searchParams.get("phone") || "").replace(/\D/g, "").slice(-10);
  if (phone.length < 6) {
    return NextResponse.json({ customer: null });
  }
  const tenantId =
    access.isAdmin && searchParams.get("tenantId")
      ? String(searchParams.get("tenantId"))
      : access.tenantId!;

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const row = await prisma.posCustomer.findFirst({
      where: { tenantId, phone: { contains: phone } },
    });
    if (!row) return NextResponse.json({ customer: null });
    return NextResponse.json({
      customer: {
        id: row.id,
        phone: row.phone,
        name: row.name,
        loyaltyPoints: row.loyaltyPoints,
        totalSpent: row.totalSpent,
        visitCount: row.visitCount,
      },
    });
  }

  const db = getSqliteDb();
  const row = db
    .prepare("SELECT * FROM pos_customers WHERE tenant_id = ? AND phone LIKE ? LIMIT 1")
    .get(tenantId, `%${phone}%`);

  if (!row) return NextResponse.json({ customer: null });
  return NextResponse.json({
    customer: {
      id: String(row.id),
      phone: String(row.phone),
      name: String(row.name),
      loyaltyPoints: Number(row.loyalty_points),
      totalSpent: Number(row.total_spent),
      visitCount: Number(row.visit_count),
    },
  });
}
