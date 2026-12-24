import { NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";
import { logAudit } from "@/lib/db/helpers";
import { getSession, randomId, sanitizeText } from "@/lib/security";

const BizReqSchema = z.object({
  action: z.enum(["request_business", "submit_freelance"]),
  note: z.string().max(400).optional(),
  title: z.string().min(3).max(120).optional(),
  category: z.string().min(2).max(80).optional(),
  description: z.string().min(5).max(800).optional(),
  rateText: z.string().max(80).optional(),
  contactPhone: z.string().max(25).optional(),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }
  const parsed = BizReqSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const now = new Date().toISOString();

  if (parsed.data.action === "request_business") {
    const cleanNote = sanitizeText(parsed.data.note || "Requesting Business/Shop Owner role", 400);
    if (isPostgresEnabled()) {
      const prisma = await getPrisma();
      await prisma.user.update({
        where: { id: session.userId },
        data: { businessRequestStatus: "pending", businessRequestNote: cleanNote },
      });
    } else {
      const db = getSqliteDb();
      db.prepare(`
        UPDATE users
        SET business_request_status = 'pending', business_request_note = ?, updated_at = ?
        WHERE id = ?
      `).run(cleanNote, now, session.userId);
    }

    await logAudit({
      actorId: session.userId,
      actorEmail: session.email,
      action: "BUSINESS_ROLE_REQUESTED",
      targetType: "user",
      targetId: session.userId,
    });
    return NextResponse.json({
      ok: true,
      message: "Business/Shop Owner conversion request submitted for Admin approval.",
    });
  }

  if (!parsed.data.title || !parsed.data.category || !parsed.data.description) {
    return NextResponse.json({ error: "Title, category, and description are required." }, { status: 400 });
  }
  const id = randomId("free");

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    await prisma.freelanceService.create({
      data: {
        id,
        userId: session.userId,
        title: sanitizeText(parsed.data.title, 120),
        category: sanitizeText(parsed.data.category, 80),
        description: sanitizeText(parsed.data.description, 800),
        rateText: sanitizeText(parsed.data.rateText || "Direct Quote", 80),
        contactPhone: sanitizeText(parsed.data.contactPhone || "", 25),
        status: "pending_review",
      },
    });
  } else {
    const db = getSqliteDb();
    db.prepare(`
      INSERT INTO freelance_services (id, user_id, title, category, description, rate_text, contact_phone, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'pending_review', ?, ?)
    `).run(
      id,
      session.userId,
      sanitizeText(parsed.data.title, 120),
      sanitizeText(parsed.data.category, 80),
      sanitizeText(parsed.data.description, 800),
      sanitizeText(parsed.data.rateText || "Direct Quote", 80),
      sanitizeText(parsed.data.contactPhone || "", 25),
      now,
      now
    );
  }

  return NextResponse.json(
    { ok: true, id, status: "pending_review", message: "Freelance service queued for Admin approval." },
    { status: 201 }
  );
}
