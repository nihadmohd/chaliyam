import { NextResponse } from "next/server";
import { z } from "zod";
import { buildPhotoFallbackMailto } from "@/lib/constants";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";
import { getGlobalSettings } from "@/lib/db/helpers";
import { getSession, randomId, sanitizeText } from "@/lib/security";

const FallbackSchema = z.object({
  entityType: z.string().min(2).max(40),
  entityId: z.string().min(1).max(80),
  entityName: z.string().min(2).max(160),
});

export async function POST(req: Request) {
  const parsed = FallbackSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid photo fallback request." }, { status: 400 });
  }
  const [settings, session] = await Promise.all([getGlobalSettings(), getSession()]);
  const entityType = sanitizeText(parsed.data.entityType, 40);
  const entityId = sanitizeText(parsed.data.entityId, 80);
  const entityName = sanitizeText(parsed.data.entityName, 160);

  const { subject, mailtoUrl, body } = buildPhotoFallbackMailto(
    entityType,
    entityId,
    entityName,
    settings.photoFallbackEmail
  );

  const id = randomId("pho");
  const refCode = `PHO-${Date.now().toString(36).toUpperCase()}`;

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    await prisma.photoSubmissionRequest.create({
      data: {
        id,
        refCode,
        entityType,
        entityId,
        entityName,
        subjectLine: subject,
        targetEmail: settings.photoFallbackEmail,
        status: "awaiting_email",
        createdById: session?.userId || null,
      },
    });
  } else {
    const db = getSqliteDb();
    db.prepare(`
      INSERT INTO photo_submission_requests (id, ref_code, entity_type, entity_id, entity_name, subject_line, target_email, status, created_by_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'awaiting_email', ?, ?)
    `).run(
      id,
      refCode,
      entityType,
      entityId,
      entityName,
      subject,
      settings.photoFallbackEmail,
      session?.userId || null,
      new Date().toISOString()
    );
  }

  return NextResponse.json({
    ok: true,
    refCode,
    targetEmail: settings.photoFallbackEmail,
    subject,
    body,
    mailtoUrl,
  });
}
