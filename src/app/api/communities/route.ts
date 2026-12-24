import { NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";
import { logAudit } from "@/lib/db/helpers";
import { getConfiguredDefaultImage } from "@/lib/db/media-helpers";
import { getApprovedCommunities } from "@/lib/db/public-queries";
import { getSession, randomId, sanitizeText, slugify } from "@/lib/security";

const CommunitySchema = z.object({
  name: z.string().min(3).max(160),
  category: z.enum(["club", "political_party", "kudumbashree", "team", "trust", "education", "religious"]),
  description: z.string().min(10).max(2000),
  wardOrArea: z.string().min(2).max(140),
  meetingSchedule: z.string().max(160).optional(),
  contactPhone: z.string().max(30).optional(),
  eventTitle: z.string().max(160).optional(),
  eventDate: z.string().max(40).optional(),
});

export async function GET() {
  const items = await getApprovedCommunities();
  return NextResponse.json({ items, total: items.length });
}

export async function POST(req: Request) {
  const parsed = CommunitySchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Please check required community details." }, { status: 400 });
  }
  const [session, defaultImg] = await Promise.all([
    getSession(),
    getConfiguredDefaultImage("community", parsed.data.category, "/images/chaliyam-heritage.jpg"),
  ]);

  const now = new Date().toISOString();
  const id = randomId("comm");
  const slug = `${slugify(parsed.data.name)}-${id.slice(-4)}`;
  const events =
    parsed.data.eventTitle && parsed.data.eventDate
      ? [
          {
            title: sanitizeText(parsed.data.eventTitle, 160),
            date: sanitizeText(parsed.data.eventDate, 40),
            location: sanitizeText(parsed.data.wardOrArea, 140),
          },
        ]
      : [];

  const name = sanitizeText(parsed.data.name, 160);
  const description = sanitizeText(parsed.data.description, 2000);
  const wardOrArea = sanitizeText(parsed.data.wardOrArea, 140);
  const meetingSchedule = parsed.data.meetingSchedule
    ? sanitizeText(parsed.data.meetingSchedule, 160)
    : null;
  const contactPhone = parsed.data.contactPhone ? sanitizeText(parsed.data.contactPhone, 30) : null;

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    await prisma.community.create({
      data: {
        id,
        slug,
        name,
        category: parsed.data.category,
        description,
        wardOrArea,
        meetingSchedule,
        contactPhone,
        members: [],
        events,
        imageUrl: defaultImg,
        galleryImages: defaultImg ? [defaultImg] : [],
        photoFallbackRef: `COMM-${id}`,
        status: "pending_review",
      },
    });
  } else {
    const db = getSqliteDb();
    db.prepare(`
      INSERT INTO communities (
        id, slug, name, category, description, ward_or_area, meeting_schedule,
        contact_phone, members, events, image_url, gallery_images, photo_fallback_ref, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_review', ?, ?)
    `).run(
      id,
      slug,
      name,
      parsed.data.category,
      description,
      wardOrArea,
      meetingSchedule,
      contactPhone,
      JSON.stringify([]),
      JSON.stringify(events),
      defaultImg,
      JSON.stringify(defaultImg ? [defaultImg] : []),
      `COMM-${id}`,
      now,
      now
    );
  }

  await logAudit({ actorId: session?.userId || null, action: "COMMUNITY_SUBMITTED", targetType: "community", targetId: id });
  return NextResponse.json(
    {
      ok: true,
      id,
      photoFallbackRef: `COMM-${id}`,
      status: "pending_review",
      message: "Community page queued for Admin approval.",
    },
    { status: 201 }
  );
}
