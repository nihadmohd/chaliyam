import { NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";
import { logAudit } from "@/lib/db/helpers";
import {
  attachSessionCookie,
  checkRateLimit,
  getClientIp,
  signSessionToken,
  verifyPassword,
} from "@/lib/security";
import type { UserRole } from "@/lib/constants";

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`login:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many sign-in attempts. Please wait before trying again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  try {
    const body = await req.json();
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
    }

    const email = parsed.data.email.trim().toLowerCase();

    let user: {
      id: string;
      email: string;
      fullName: string;
      passwordHash: string;
      role: string;
      status: string;
      tenantId: string | null;
    } | null = null;

    if (isPostgresEnabled()) {
      const prisma = await getPrisma();
      const row = await prisma.user.findUnique({
        where: { email },
        select: {
          id: true,
          email: true,
          fullName: true,
          passwordHash: true,
          role: true,
          status: true,
          tenantId: true,
        },
      });
      if (row) user = row;
    } else {
      const db = getSqliteDb();
      const r = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
      if (r) {
        user = {
          id: String(r.id),
          email: String(r.email),
          fullName: String(r.full_name),
          passwordHash: String(r.password_hash),
          role: String(r.role),
          status: String(r.status),
          tenantId: r.tenant_id ? String(r.tenant_id) : null,
        };
      }
    }

    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    if (user.status === "pending_review") {
      return NextResponse.json(
        {
          error:
            "Your account is awaiting manual Admin verification. OTP login is disabled on Chaliyam for community safety.",
          status: user.status,
        },
        { status: 403 }
      );
    }
    if (user.status === "rejected" || user.status === "suspended") {
      return NextResponse.json(
        {
          error: `Account is currently ${user.status}. Contact Chaliyam Admin for assistance.`,
          status: user.status,
        },
        { status: 403 }
      );
    }

    const sessionPayload = {
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role as UserRole,
      status: user.status,
      tenantId: user.tenantId,
    };

    const token = await signSessionToken(sessionPayload);
    const res = NextResponse.json({ ok: true, user: sessionPayload });
    attachSessionCookie(res, token);

    await logAudit({
      actorId: sessionPayload.userId,
      actorEmail: sessionPayload.email,
      action: "USER_LOGIN",
      targetType: "user",
      targetId: sessionPayload.userId,
      ipAddress: ip,
    });

    return res;
  } catch {
    return NextResponse.json({ error: "Unable to sign in right now." }, { status: 500 });
  }
}
