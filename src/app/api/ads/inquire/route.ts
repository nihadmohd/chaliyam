import { NextResponse } from "next/server";
import { z } from "zod";
import { buildAdInquiryMailto } from "@/lib/constants";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";
import { getGlobalSettings, logAudit } from "@/lib/db/helpers";
import { checkRateLimit, getClientIp, getSession, randomId, sanitizeText } from "@/lib/security";

const AdInquirySchema = z.object({
  listingId: z.string().min(1).max(80).optional(),
  listingName: z.string().min(2).max(160),
  listingSlug: z.string().max(160).optional(),
  contactName: z.string().max(120).optional(),
  contactEmail: z.string().max(180).optional(),
  messageNote: z.string().max(600).optional(),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`ad-inquire:${ip}`, 25, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many inquiry requests. Please wait a moment." },
      { status: 429 }
    );
  }

  const parsed = AdInquirySchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid ad inquiry payload." }, { status: 400 });
  }

  const [session, settings] = await Promise.all([getSession(), getGlobalSettings()]);
  const targetEmail = settings.adInquiryEmail || settings.napEmail || settings.photoFallbackEmail;
  const cleanName = sanitizeText(parsed.data.listingName, 160);
  const listingId = parsed.data.listingId ? sanitizeText(parsed.data.listingId, 80) : "general";
  const listingSlug = parsed.data.listingSlug ? sanitizeText(parsed.data.listingSlug, 160) : "";

  const mail = buildAdInquiryMailto(
    listingId,
    cleanName,
    listingSlug,
    targetEmail,
    settings.adRateCardText
  );
  const id = randomId("adinq");
  const refCode = `AD-${id.slice(-8).toUpperCase()}`;
  const contactName = parsed.data.contactName
    ? sanitizeText(parsed.data.contactName, 120)
    : session?.fullName || null;
  const contactEmail = parsed.data.contactEmail
    ? sanitizeText(parsed.data.contactEmail, 180)
    : session?.email || null;
  const messageNote = parsed.data.messageNote
    ? sanitizeText(parsed.data.messageNote, 600)
    : null;

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    await prisma.adInquiry.create({
      data: {
        id,
        refCode,
        listingId: parsed.data.listingId || null,
        listingName: cleanName,
        contactName,
        contactEmail,
        subjectLine: mail.subject,
        targetEmail,
        messageNote,
        status: "awaiting_email",
        createdById: session?.userId || null,
      },
    });
  } else {
    const db = getSqliteDb();
    db.prepare(`
      INSERT INTO ad_inquiries (
        id, ref_code, listing_id, listing_name, contact_name, contact_email,
        subject_line, target_email, message_note, status, created_by_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'awaiting_email', ?, ?)
    `).run(
      id,
      refCode,
      parsed.data.listingId || null,
      cleanName,
      contactName,
      contactEmail,
      mail.subject,
      targetEmail,
      messageNote,
      session?.userId || null,
      new Date().toISOString()
    );
  }

  await logAudit({
    actorId: session?.userId || null,
    actorEmail: session?.email || null,
    action: "AD_INQUIRY_CREATED",
    targetType: "ad_inquiry",
    targetId: id,
    details: { listingId, listingName: cleanName, refCode },
    ipAddress: ip,
  });

  return NextResponse.json({
    ok: true,
    id,
    refCode,
    targetEmail,
    rateCardText: settings.adRateCardText,
    ...mail,
  });
}
