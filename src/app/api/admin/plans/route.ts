import { NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";
import { logAudit, mapPlanRow } from "@/lib/db/helpers";
import { getSession, isAdminRole, randomId, sanitizeText, slugify } from "@/lib/security";

const PlanCreateSchema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().min(4).max(400),
  priceInr: z.number().int().min(0).max(1_000_000),
  billingCycle: z.enum(["monthly", "yearly", "free", "one_time"]).default("monthly"),
  features: z.array(z.string().max(120)).default([]),
  isActive: z.boolean().default(true),
  isDefaultTrial: z.boolean().default(false),
  trialDays: z.number().int().min(0).max(365).default(7),
});

export async function GET() {
  const session = await getSession();
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const rows = await prisma.subscriptionPlan.findMany({ orderBy: { sortOrder: "asc" } });
    return NextResponse.json({ plans: rows.map(mapPlanRow) });
  }
  const db = getSqliteDb();
  const plans = db.prepare("SELECT * FROM subscription_plans ORDER BY sort_order ASC").all().map(mapPlanRow);
  return NextResponse.json({ plans });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const parsed = PlanCreateSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid subscription plan fields." }, { status: 400 });
  }
  const now = new Date().toISOString();
  const id = randomId("plan");
  const slug = `${slugify(parsed.data.name)}-${id.slice(-4)}`;
  const features = parsed.data.features.map((f) => sanitizeText(f, 120));
  const cleanName = sanitizeText(parsed.data.name, 120);
  const cleanDesc = sanitizeText(parsed.data.description, 400);

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    if (parsed.data.isDefaultTrial) {
      await prisma.subscriptionPlan.updateMany({ data: { isDefaultTrial: false } });
    }
    await prisma.subscriptionPlan.create({
      data: {
        id,
        slug,
        name: cleanName,
        description: cleanDesc,
        priceInr: parsed.data.priceInr,
        billingCycle: parsed.data.billingCycle,
        features,
        isActive: parsed.data.isActive,
        isDefaultTrial: parsed.data.isDefaultTrial,
        trialDays: parsed.data.trialDays,
        sortOrder: 10,
      },
    });
  } else {
    const db = getSqliteDb();
    if (parsed.data.isDefaultTrial) {
      db.prepare("UPDATE subscription_plans SET is_default_trial = 0").run();
    }
    db.prepare(`
      INSERT INTO subscription_plans (id, slug, name, description, price_inr, billing_cycle, features, is_active, is_default_trial, trial_days, sort_order, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 10, ?, ?)
    `).run(
      id,
      slug,
      cleanName,
      cleanDesc,
      parsed.data.priceInr,
      parsed.data.billingCycle,
      JSON.stringify(features),
      parsed.data.isActive ? 1 : 0,
      parsed.data.isDefaultTrial ? 1 : 0,
      parsed.data.trialDays,
      now,
      now
    );
  }
  await logAudit({ actorId: session.userId, actorEmail: session.email, action: "PLAN_CREATED", targetType: "plan", targetId: id });
  return NextResponse.json({ ok: true, id }, { status: 201 });
}

export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const body = (await req.json()) as {
    id: string;
    isActive?: boolean;
    priceInr?: number;
    name?: string;
    isDefaultTrial?: boolean;
    trialDays?: number;
  };

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const existing = await prisma.subscriptionPlan.findUnique({ where: { id: body.id } });
    if (!existing) return NextResponse.json({ error: "Plan not found." }, { status: 404 });
    if (body.isDefaultTrial) {
      await prisma.subscriptionPlan.updateMany({ data: { isDefaultTrial: false } });
    }
    await prisma.subscriptionPlan.update({
      where: { id: body.id },
      data: {
        isActive: body.isActive !== undefined ? body.isActive : existing.isActive,
        priceInr: body.priceInr !== undefined ? Math.max(0, Math.round(body.priceInr)) : existing.priceInr,
        name: body.name ? sanitizeText(body.name, 120) : existing.name,
        isDefaultTrial: body.isDefaultTrial !== undefined ? body.isDefaultTrial : existing.isDefaultTrial,
        trialDays: body.trialDays !== undefined ? Math.max(0, Math.round(body.trialDays)) : existing.trialDays,
      },
    });
    return NextResponse.json({ ok: true });
  }

  const db = getSqliteDb();
  const existing = db.prepare("SELECT * FROM subscription_plans WHERE id = ?").get(body.id);
  if (!existing) return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  if (body.isDefaultTrial) {
    db.prepare("UPDATE subscription_plans SET is_default_trial = 0").run();
  }
  db.prepare(`
    UPDATE subscription_plans
    SET is_active = ?, price_inr = ?, name = ?, is_default_trial = ?, trial_days = ?, updated_at = ?
    WHERE id = ?
  `).run(
    body.isActive !== undefined ? (body.isActive ? 1 : 0) : Number(existing.is_active),
    body.priceInr !== undefined ? Math.max(0, Math.round(body.priceInr)) : Number(existing.price_inr),
    body.name ? sanitizeText(body.name, 120) : String(existing.name),
    body.isDefaultTrial !== undefined ? (body.isDefaultTrial ? 1 : 0) : Number(existing.is_default_trial),
    body.trialDays !== undefined ? Math.max(0, Math.round(body.trialDays)) : Number(existing.trial_days),
    new Date().toISOString(),
    body.id
  );
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const session = await getSession();
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Plan id required." }, { status: 400 });

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    await prisma.subscriptionPlan.deleteMany({ where: { id } });
  } else {
    const db = getSqliteDb();
    db.prepare("DELETE FROM subscription_plans WHERE id = ?").run(id);
  }
  await logAudit({ actorId: session.userId, actorEmail: session.email, action: "PLAN_DELETED", targetType: "plan", targetId: id });
  return NextResponse.json({ ok: true });
}
