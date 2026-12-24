import { NextResponse } from "next/server";
import { z } from "zod";
import { CHALIYAM_COORDS, SITE_URL } from "@/lib/constants";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";
import { getGlobalSettings, logAudit } from "@/lib/db/helpers";
import { getConfiguredDefaultImage } from "@/lib/db/media-helpers";
import { getApprovedDirectoryListings } from "@/lib/db/public-queries";
import { getSession, randomId, safeUrl, sanitizeText, slugify } from "@/lib/security";

const CreateDirSchema = z.object({
  name: z.string().min(2).max(160),
  category: z.string().min(2).max(80),
  subCategory: z.string().max(100).optional(),
  description: z.string().min(10).max(2000),
  address: z.string().min(5).max(300),
  landmark: z.string().max(160).optional(),
  googleMapsUrl: z.string().max(500).optional(),
  phone: z.string().max(30).optional(),
  whatsapp: z.string().max(30).optional(),
  email: z.string().email().max(180).optional().or(z.literal("")),
  operatingHours: z.string().max(300).optional(),
  services: z.string().max(500).optional(),
  products: z.string().max(500).optional(),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const category = (searchParams.get("category") || "").trim();
  const featured = searchParams.get("featured") === "1";

  const rows = await getApprovedDirectoryListings();

  const filtered = rows.filter((item) => {
    if (category && category !== "All" && item.category !== category) return false;
    if (featured && !item.isFeatured) return false;
    if (q) {
      const hay = [
        item.name,
        item.category,
        item.subCategory || "",
        item.description,
        item.landmark || "",
        item.services.join(" "),
        item.products.join(" "),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    }
    return true;
  });

  return NextResponse.json({ items: filtered, total: filtered.length });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = CreateDirSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please fill out all required business page fields.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const [session, settings, mainImage] = await Promise.all([
      getSession(),
      getGlobalSettings(),
      getConfiguredDefaultImage("directory", parsed.data.category, "/images/chaliyam-hero.jpg"),
    ]);

    const now = new Date();
    const id = randomId("dir");
    const baseSlug = slugify(parsed.data.name) || id;

    const mapsUrl = safeUrl(
      parsed.data.googleMapsUrl,
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(parsed.data.name + ", Chaliyam, Kozhikode")}`
    );
    const services = (parsed.data.services || "")
      .split(",")
      .map((s) => sanitizeText(s, 80))
      .filter(Boolean);
    const products = (parsed.data.products || "")
      .split(",")
      .map((s) => sanitizeText(s, 80))
      .filter(Boolean);
    const hoursStr = sanitizeText(parsed.data.operatingHours || "08:00 AM - 09:00 PM", 200);
    const hoursObj = {
      mon: hoursStr,
      tue: hoursStr,
      wed: hoursStr,
      thu: hoursStr,
      fri: hoursStr,
      sat: hoursStr,
      sun: hoursStr,
    };
    const autoDeleteAtDate = new Date(
      now.getTime() + settings.autoDeleteUnapprovedDays * 86_400_000
    );
    const autoDeleteAt = autoDeleteAtDate.toISOString();
    const photoFallbackRef = `DIR-${id}`;
    const cleanName = sanitizeText(parsed.data.name, 160);
    const cleanCat = sanitizeText(parsed.data.category, 80);
    const cleanSubCat = sanitizeText(parsed.data.subCategory || "", 100) || null;
    const cleanDesc = sanitizeText(parsed.data.description, 2000);
    const cleanAddress = sanitizeText(parsed.data.address, 300);
    const cleanLandmark = sanitizeText(parsed.data.landmark || "Chaliyam", 160);
    const cleanPhone = sanitizeText(parsed.data.phone || "", 30) || null;
    const cleanWhatsapp = sanitizeText(parsed.data.whatsapp || "", 30) || null;
    const cleanEmail = parsed.data.email ? parsed.data.email.trim().toLowerCase() : null;

    let slug = baseSlug;

    if (isPostgresEnabled()) {
      const prisma = await getPrisma();
      const clash = await prisma.directoryListing.findUnique({
        where: { slug: baseSlug },
        select: { id: true },
      });
      if (clash) slug = `${baseSlug}-${id.slice(-4)}`;

      await prisma.directoryListing.create({
        data: {
          id,
          slug,
          tenantId: null,
          ownerId: session?.userId || null,
          name: cleanName,
          category: cleanCat,
          subCategory: cleanSubCat,
          description: cleanDesc,
          address: cleanAddress,
          landmark: cleanLandmark,
          googleMapsUrl: mapsUrl,
          lat: CHALIYAM_COORDS.lat,
          lng: CHALIYAM_COORDS.lng,
          phone: cleanPhone,
          whatsapp: cleanWhatsapp,
          email: cleanEmail,
          website: `${SITE_URL}/directory/${slug}`,
          mainImage,
          galleryImages: [mainImage],
          operatingHours: hoursObj,
          services,
          products,
          isFeatured: false,
          isVerified: false,
          status: "pending_review",
          photoFallbackRef,
          autoDeleteAt: autoDeleteAtDate,
        },
      });
    } else {
      const db = getSqliteDb();
      const clash = db.prepare("SELECT id FROM directory_listings WHERE slug = ?").get(baseSlug);
      if (clash) slug = `${baseSlug}-${id.slice(-4)}`;

      db.prepare(`
        INSERT INTO directory_listings (
          id, slug, tenant_id, owner_id, name, category, sub_category, description,
          address, landmark, google_maps_url, lat, lng, phone, whatsapp, email, website,
          main_image, gallery_images, operating_hours, services, products,
          is_featured, is_verified, status, photo_fallback_ref, auto_delete_at, created_at, updated_at
        ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 'pending_review', ?, ?, ?, ?)
      `).run(
        id,
        slug,
        session?.userId || null,
        cleanName,
        cleanCat,
        cleanSubCat,
        cleanDesc,
        cleanAddress,
        cleanLandmark,
        mapsUrl,
        CHALIYAM_COORDS.lat,
        CHALIYAM_COORDS.lng,
        cleanPhone,
        cleanWhatsapp,
        cleanEmail,
        `${SITE_URL}/directory/${slug}`,
        mainImage,
        JSON.stringify([mainImage]),
        JSON.stringify(hoursObj),
        JSON.stringify(services),
        JSON.stringify(products),
        photoFallbackRef,
        autoDeleteAt,
        now.toISOString(),
        now.toISOString()
      );
    }

    await logAudit({
      actorId: session?.userId || null,
      actorEmail: session?.email || null,
      action: "DIRECTORY_SUBMITTED",
      targetType: "directory",
      targetId: id,
      details: { name: parsed.data.name, slug },
    });

    return NextResponse.json(
      {
        ok: true,
        id,
        slug,
        status: "pending_review",
        photoFallbackRef,
        autoDeleteAt,
        message: "Business page submitted! Status: pending_review. Admin will approve it shortly.",
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Could not submit business page." }, { status: 500 });
  }
}
