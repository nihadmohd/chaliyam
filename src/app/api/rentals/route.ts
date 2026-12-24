import { NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";
import { logAudit } from "@/lib/db/helpers";
import { getConfiguredDefaultImage } from "@/lib/db/media-helpers";
import { getApprovedRentals } from "@/lib/db/public-queries";
import { getSession, randomId, sanitizeText, slugify } from "@/lib/security";

const RentalSchema = z.object({
  ownerName: z.string().min(2).max(120),
  title: z.string().min(3).max(160),
  category: z.enum(["car", "bike", "scooter", "van", "ev", "driver_male", "driver_female"]),
  bookingMode: z.enum(["vehicle_only", "driver_only", "both"]),
  description: z.string().min(10).max(1500),
  dailyRateText: z.string().min(2).max(120),
  transmission: z.string().max(40).optional(),
  fuelType: z.string().max(40).optional(),
  seats: z.number().int().min(0).max(60).optional(),
  location: z.string().min(2).max(160),
  contactPhone: z.string().min(8).max(25),
  contactWhatsapp: z.string().max(25).optional(),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const category = (searchParams.get("category") || "").trim();
  const mode = (searchParams.get("mode") || "").trim();

  const rows = await getApprovedRentals();
  const items = rows.filter((r) => {
    if (category && category !== "all" && r.category !== category) return false;
    if (mode && mode !== "all" && r.bookingMode !== mode) return false;
    return true;
  });

  return NextResponse.json({ items, total: items.length });
}

export async function POST(req: Request) {
  const parsed = RentalSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Please check all required rental fields." }, { status: 400 });
  }
  const [session, defaultImg] = await Promise.all([
    getSession(),
    getConfiguredDefaultImage("rentals", parsed.data.category, "/images/chaliyam-transport.jpg"),
  ]);
  const now = new Date().toISOString();
  const id = randomId("ren");
  const slug = `${slugify(parsed.data.title)}-${id.slice(-4)}`;

  const ownerName = sanitizeText(parsed.data.ownerName, 120);
  const title = sanitizeText(parsed.data.title, 160);
  const description = sanitizeText(parsed.data.description, 1500);
  const dailyRateText = sanitizeText(parsed.data.dailyRateText, 120);
  const transmission = parsed.data.transmission ? sanitizeText(parsed.data.transmission, 40) : null;
  const fuelType = parsed.data.fuelType ? sanitizeText(parsed.data.fuelType, 40) : null;
  const seats = parsed.data.seats ?? 0;
  const location = sanitizeText(parsed.data.location, 160);
  const contactPhone = sanitizeText(parsed.data.contactPhone, 25);
  const contactWhatsapp = parsed.data.contactWhatsapp
    ? sanitizeText(parsed.data.contactWhatsapp, 25)
    : null;

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    await prisma.rentalListing.create({
      data: {
        id,
        slug,
        ownerId: session?.userId || null,
        ownerName,
        title,
        category: parsed.data.category,
        bookingMode: parsed.data.bookingMode,
        description,
        dailyRateText,
        transmission,
        fuelType,
        seats,
        location,
        contactPhone,
        contactWhatsapp,
        images: [defaultImg],
        isAvailable: true,
        status: "pending_review",
      },
    });
  } else {
    const db = getSqliteDb();
    db.prepare(`
      INSERT INTO rental_listings (
        id, slug, owner_id, owner_name, title, category, booking_mode, description,
        daily_rate_text, transmission, fuel_type, seats, location, contact_phone,
        contact_whatsapp, images, is_available, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'pending_review', ?, ?)
    `).run(
      id,
      slug,
      session?.userId || null,
      ownerName,
      title,
      parsed.data.category,
      parsed.data.bookingMode,
      description,
      dailyRateText,
      transmission,
      fuelType,
      seats,
      location,
      contactPhone,
      contactWhatsapp,
      JSON.stringify([defaultImg]),
      now,
      now
    );
  }

  await logAudit({ actorId: session?.userId || null, action: "RENTAL_SUBMITTED", targetType: "rental", targetId: id });
  return NextResponse.json(
    {
      ok: true,
      id,
      status: "pending_review",
      message: "Rental listing submitted (Direct Deal / COD model — no platform payment gateway).",
    },
    { status: 201 }
  );
}
