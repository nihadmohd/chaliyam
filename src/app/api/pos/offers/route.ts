import { NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";
import { evaluatePosAccess } from "@/lib/pos/access";
import { getSession, randomId, sanitizeText } from "@/lib/security";

const OfferSchema = z.object({
  tenantId: z.string().optional(),
  name: z.string().min(3).max(120),
  type: z.enum(["bogo", "combo", "festival_percent", "flat_min_cart"]),
  value: z.number().nonnegative(),
  minCartValue: z.number().nonnegative().default(0),
  targetCategory: z.string().max(80).optional().nullable(),
  targetProductId: z.string().max(80).optional().nullable(),
});

export async function POST(req: Request) {
  const session = await getSession();
  const access = await evaluatePosAccess(session);
  if (!access.allowed) {
    return NextResponse.json(
      { error: access.message },
      { status: access.reason === "UNAUTHENTICATED" ? 401 : 403 }
    );
  }
  const parsed = OfferSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid offer configuration." }, { status: 400 });
  }
  const tenantId =
    access.isAdmin && parsed.data.tenantId ? parsed.data.tenantId : access.tenantId!;
  const id = randomId("off");
  const cleanName = sanitizeText(parsed.data.name, 120);

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    await prisma.posOffer.create({
      data: {
        id,
        tenantId,
        name: cleanName,
        type: parsed.data.type,
        value: parsed.data.value,
        minCartValue: parsed.data.minCartValue,
        targetCategory: parsed.data.targetCategory || null,
        targetProductId: parsed.data.targetProductId || null,
        isActive: true,
      },
    });
  } else {
    const db = getSqliteDb();
    db.prepare(`
      INSERT INTO pos_offers (id, tenant_id, name, type, value, min_cart_value, target_category, target_product_id, is_active, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `).run(
      id,
      tenantId,
      cleanName,
      parsed.data.type,
      parsed.data.value,
      parsed.data.minCartValue,
      parsed.data.targetCategory || null,
      parsed.data.targetProductId || null,
      new Date().toISOString()
    );
  }
  return NextResponse.json({ ok: true, id }, { status: 201 });
}

export async function PATCH(req: Request) {
  const session = await getSession();
  const access = await evaluatePosAccess(session);
  if (!access.allowed) {
    return NextResponse.json(
      { error: access.message },
      { status: access.reason === "UNAUTHENTICATED" ? 401 : 403 }
    );
  }
  const { id, isActive } = (await req.json()) as { id: string; isActive: boolean };

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    await prisma.posOffer.updateMany({
      where: access.isAdmin ? { id } : { id, tenantId: access.tenantId! },
      data: { isActive: Boolean(isActive) },
    });
  } else {
    const db = getSqliteDb();
    if (access.isAdmin) {
      db.prepare("UPDATE pos_offers SET is_active = ? WHERE id = ?").run(isActive ? 1 : 0, id);
    } else {
      db.prepare("UPDATE pos_offers SET is_active = ? WHERE id = ? AND tenant_id = ?").run(
        isActive ? 1 : 0,
        id,
        access.tenantId!
      );
    }
  }
  return NextResponse.json({ ok: true });
}
