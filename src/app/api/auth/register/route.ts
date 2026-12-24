import { NextResponse } from "next/server";
import { z } from "zod";
import { ALLOWED_EMAIL_DOMAINS, isWhitelistedEmail } from "@/lib/constants";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";
import { getGlobalSettings, logAudit } from "@/lib/db/helpers";
import {
  checkRateLimit,
  getClientIp,
  hashPassword,
  randomId,
  sanitizeText,
} from "@/lib/security";

const RegisterSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email().max(180),
  password: z.string().min(8).max(120),
  phone: z.string().min(8).max(20).optional(),
  ward: z.string().max(120).optional(),
  bio: z.string().max(600).optional(),
  requestBusinessOwner: z.boolean().optional(),
  businessName: z.string().max(160).optional(),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`register:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please retry shortly." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  try {
    const body = await req.json();
    const parsed = RegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please check all required registration fields.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    if (!isWhitelistedEmail(email)) {
      return NextResponse.json(
        {
          error:
            "Registration restricted: email domain is not on the Chaliyam 25-domain whitelist.",
          allowedDomains: ALLOWED_EMAIL_DOMAINS,
        },
        { status: 403 }
      );
    }

    const settings = await getGlobalSettings();
    const now = new Date();
    const id = randomId("usr");
    const wantBiz = Boolean(parsed.data.requestBusinessOwner);
    let trialDays = settings.defaultTrialDays;
    let trialPlanId: string | null = null;

    if (isPostgresEnabled()) {
      const prisma = await getPrisma();
      const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
      if (existing) {
        return NextResponse.json(
          { error: "An account with this email address already exists." },
          { status: 409 }
        );
      }

      const trialPlan = await prisma.subscriptionPlan.findFirst({
        where: { isDefaultTrial: true, isActive: true },
        select: { id: true, trialDays: true },
      });
      if (trialPlan) {
        trialDays = trialPlan.trialDays;
        trialPlanId = trialPlan.id;
      }

      const trialEndsAtDate = new Date(now.getTime() + trialDays * 86_400_000);
      const autoDeleteAtDate = new Date(
        now.getTime() + settings.autoDeleteUnapprovedDays * 86_400_000
      );

      await prisma.user.create({
        data: {
          id,
          email,
          passwordHash: hashPassword(parsed.data.password),
          fullName: sanitizeText(parsed.data.fullName, 120),
          phone: parsed.data.phone ? sanitizeText(parsed.data.phone, 20) : null,
          ward: parsed.data.ward ? sanitizeText(parsed.data.ward, 120) : "Chaliyam",
          bio: parsed.data.bio ? sanitizeText(parsed.data.bio, 600) : null,
          role: "STANDARD_USER",
          status: "pending_review",
          businessRequestStatus: wantBiz ? "pending" : "none",
          businessRequestNote: wantBiz
            ? sanitizeText(parsed.data.businessName || "Requested Business Owner Role", 200)
            : null,
          isProminent: false,
          tenantId: null,
          subscriptionPlanId: trialPlanId,
          trialEndsAt: trialEndsAtDate,
          autoDeleteAt: autoDeleteAtDate,
        },
      });

      await logAudit({
        actorId: id,
        actorEmail: email,
        action: "USER_REGISTERED_PENDING",
        targetType: "user",
        targetId: id,
        details: { wantBiz, autoDeleteAt: autoDeleteAtDate.toISOString() },
        ipAddress: ip,
      });

      return NextResponse.json(
        {
          ok: true,
          status: "pending_review",
          message: `Account registered! No OTP is required — your account is queued for manual Admin approval. Unapproved accounts auto-delete after ${settings.autoDeleteUnapprovedDays} days.`,
          autoDeleteAt: autoDeleteAtDate.toISOString(),
          trialDays,
        },
        { status: 201 }
      );
    }

    const db = getSqliteDb();
    const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email address already exists." },
        { status: 409 }
      );
    }

    const trialPlan = db
      .prepare("SELECT id, trial_days FROM subscription_plans WHERE is_default_trial = 1 AND is_active = 1 LIMIT 1")
      .get();

    trialDays = trialPlan ? Number(trialPlan.trial_days) : settings.defaultTrialDays;
    trialPlanId = trialPlan ? String(trialPlan.id) : null;
    const trialEndsAt = new Date(now.getTime() + trialDays * 86_400_000).toISOString();
    const autoDeleteAt = new Date(
      now.getTime() + settings.autoDeleteUnapprovedDays * 86_400_000
    ).toISOString();

    db.prepare(`
      INSERT INTO users (
        id, email, password_hash, full_name, phone, ward, bio, role, status,
        business_request_status, business_request_note, is_prominent,
        tenant_id, subscription_plan_id, trial_ends_at, auto_delete_at,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'STANDARD_USER', 'pending_review', ?, ?, 0, NULL, ?, ?, ?, ?, ?)
    `).run(
      id,
      email,
      hashPassword(parsed.data.password),
      sanitizeText(parsed.data.fullName, 120),
      parsed.data.phone ? sanitizeText(parsed.data.phone, 20) : null,
      parsed.data.ward ? sanitizeText(parsed.data.ward, 120) : "Chaliyam",
      parsed.data.bio ? sanitizeText(parsed.data.bio, 600) : null,
      wantBiz ? "pending" : "none",
      wantBiz
        ? sanitizeText(parsed.data.businessName || "Requested Business Owner Role", 200)
        : null,
      trialPlanId,
      trialEndsAt,
      autoDeleteAt,
      now.toISOString(),
      now.toISOString()
    );

    await logAudit({
      actorId: id,
      actorEmail: email,
      action: "USER_REGISTERED_PENDING",
      targetType: "user",
      targetId: id,
      details: { wantBiz, autoDeleteAt },
      ipAddress: ip,
    });

    return NextResponse.json(
      {
        ok: true,
        status: "pending_review",
        message: `Account registered! No OTP is required — your account is queued for manual Admin approval. Unapproved accounts auto-delete after ${settings.autoDeleteUnapprovedDays} days.`,
        autoDeleteAt,
        trialDays,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Registration failed. Please try again." }, { status: 500 });
  }
}
