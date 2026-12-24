import { NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";
import { logAudit } from "@/lib/db/helpers";
import { getConfiguredDefaultImage } from "@/lib/db/media-helpers";
import { getApprovedTourismSpots } from "@/lib/db/public-queries";
import { getSession, isVerifiedRole, randomId, safeUrl, sanitizeText, slugify } from "@/lib/security";

const TourismSchema = z.object({
  name: z.string().min(3).max(160),
  spotType: z.enum(["trip_spot", "food_spot", "stay"]),
  summary: z.string().min(10).max(300),
  description: z.string().min(15).max(2000),
  highlights: z.string().max(400).optional(),
  bestTime: z.string().max(120).optional(),
  mapsUrl: z.string().max(500).optional(),
  address: z.string().min(3).max(240),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const type = (searchParams.get("type") || "").trim();

  const rows = await getApprovedTourismSpots();
  const items = rows.filter((s) => (!type || type === "all" ? true : s.spotType === type));

  return NextResponse.json({ items, total: items.length });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !isVerifiedRole(session.role)) {
    return NextResponse.json(
      { error: "Only Verified Users or Admins can add tourism guides." },
      { status: 403 }
    );
  }
  const parsed = TourismSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid tourism spot details." }, { status: 400 });
  }
  const now = new Date().toISOString();
  const id = randomId("tour");
  const slug = `${slugify(parsed.data.name)}-${id.slice(-4)}`;
  const highlights = (parsed.data.highlights || "")
    .split(",")
    .map((h) => sanitizeText(h, 60))
    .filter(Boolean);
  const mapsUrl = safeUrl(
    parsed.data.mapsUrl,
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(parsed.data.name + ", Chaliyam, Kerala")}`
  );
  const fallbackImg =
    parsed.data.spotType === "food_spot"
      ? "/images/chaliyam-bakery.jpg"
      : parsed.data.spotType === "stay"
        ? "/images/chaliyam-transport.jpg"
        : "/images/chaliyam-garden.jpg";
  const img = await getConfiguredDefaultImage("tourism", parsed.data.spotType, fallbackImg);

  const name = sanitizeText(parsed.data.name, 160);
  const summary = sanitizeText(parsed.data.summary, 300);
  const description = sanitizeText(parsed.data.description, 2000);
  const bestTime = parsed.data.bestTime ? sanitizeText(parsed.data.bestTime, 120) : null;
  const address = sanitizeText(parsed.data.address, 240);

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    await prisma.tourismSpot.create({
      data: {
        id,
        slug,
        name,
        spotType: parsed.data.spotType,
        summary,
        description,
        highlights,
        bestTime,
        mapsUrl,
        address,
        imageUrl: img,
        galleryImages: img ? [img] : [],
        submittedById: session.userId,
        status: "pending_review",
      },
    });
  } else {
    const db = getSqliteDb();
    db.prepare(`
      INSERT INTO tourism_spots (
        id, slug, name, spot_type, summary, description, highlights,
        best_time, maps_url, address, image_url, gallery_images, submitted_by_id, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_review', ?, ?)
    `).run(
      id,
      slug,
      name,
      parsed.data.spotType,
      summary,
      description,
      JSON.stringify(highlights),
      bestTime,
      mapsUrl,
      address,
      img,
      JSON.stringify(img ? [img] : []),
      session.userId,
      now,
      now
    );
  }

  await logAudit({ actorId: session.userId, action: "TOURISM_SPOT_SUBMITTED", targetType: "tourism", targetId: id });
  return NextResponse.json(
    { ok: true, id, status: "pending_review", message: "Tourism spot submitted for Admin approval." },
    { status: 201 }
  );
}
