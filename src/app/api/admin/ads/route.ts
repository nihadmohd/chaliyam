import { NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";
import { getGlobalSettings, logAudit } from "@/lib/db/helpers";
import { getAdInquiries, getShopAds } from "@/lib/db/ads-helpers";
import { getSession, isAdminRole, randomId, safeUrl, sanitizeImageUrl, sanitizeText } from "@/lib/security";

const CreateAdSchema = z.object({
  listingId: z.string().min(1),
  headline: z.string().min(3).max(140),
  description: z.string().min(5).max(500),
  imageUrl: z.string().nullable().optional(),
  ctaLabel: z.string().min(2).max(40).default("View Offer"),
  ctaUrl: z.string().max(400).optional().nullable(),
  placement: z.enum(["shop_page", "shop_and_directory", "homepage_featured"]).default("shop_and_directory"),
  amountInr: z.number().int().min(0).max(1_000_000).default(0),
  startsAt: z.string().max(40).optional().nullable(),
  endsAt: z.string().max(40).optional().nullable(),
  isActive: z.boolean().default(true),
  inquiryId: z.string().optional(),
});

const PatchAdSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update_ad"),
    id: z.string().min(1),
    headline: z.string().min(3).max(140).optional(),
    description: z.string().min(5).max(500).optional(),
    imageUrl: z.string().nullable().optional(),
    ctaLabel: z.string().min(2).max(40).optional(),
    ctaUrl: z.string().max(400).optional().nullable(),
    placement: z.enum(["shop_page", "shop_and_directory", "homepage_featured"]).optional(),
    amountInr: z.number().int().min(0).max(1_000_000).optional(),
    startsAt: z.string().max(40).optional().nullable(),
    endsAt: z.string().max(40).optional().nullable(),
    isActive: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("update_inquiry_status"),
    id: z.string().min(1),
    status: z.enum(["awaiting_email", "replied", "approved_live", "closed"]),
  }),
]);

export async function GET() {
  const session = await getSession();
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Super Admin or Admin privileges required." }, { status: 403 });
  }

  const [settings, shopAds, adInquiries] = await Promise.all([
    getGlobalSettings(),
    getShopAds(false),
    getAdInquiries(),
  ]);

  let listings;
  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    listings = await prisma.directoryListing.findMany({
      where: { status: { not: "rejected" } },
      select: {
        id: true,
        slug: true,
        name: true,
        category: true,
        status: true,
        mainImage: true,
        whatsapp: true,
        phone: true,
      },
      orderBy: { name: "asc" },
    });
  } else {
    const db = getSqliteDb();
    listings = db
      .prepare("SELECT id, slug, name, category, status, main_image, whatsapp, phone FROM directory_listings WHERE status != 'rejected' ORDER BY name ASC")
      .all()
      .map((r) => ({
        id: String(r.id),
        slug: String(r.slug),
        name: String(r.name),
        category: String(r.category),
        status: String(r.status),
        mainImage: r.main_image ? String(r.main_image) : null,
        whatsapp: r.whatsapp ? String(r.whatsapp) : null,
        phone: r.phone ? String(r.phone) : null,
      }));
  }

  const totalAdRevenueInr = shopAds.reduce((sum, a) => sum + (a.amountInr || 0), 0);

  return NextResponse.json({
    shopAds,
    adInquiries,
    listings,
    totalAdRevenueInr,
    adSettings: {
      adInquiryEmail: settings.adInquiryEmail,
      adRateCardText: settings.adRateCardText,
      showEmptyAdSlots: settings.showEmptyAdSlots,
    },
  });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const parsed = CreateAdSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid shop ad fields.", details: parsed.error.flatten() }, { status: 400 });
  }

  const d = parsed.data;
  const id = randomId("ad");
  const now = new Date().toISOString();
  const cleanImg = sanitizeImageUrl(d.imageUrl);
  const headline = sanitizeText(d.headline, 140);
  const description = sanitizeText(d.description, 500);
  const ctaLabel = sanitizeText(d.ctaLabel, 40);

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const listing = await prisma.directoryListing.findUnique({
      where: { id: d.listingId },
      select: { id: true, slug: true, name: true },
    });
    if (!listing) {
      return NextResponse.json({ error: "Selected shop listing not found." }, { status: 404 });
    }
    const cleanCtaUrl = d.ctaUrl ? safeUrl(d.ctaUrl, `/directory/${listing.slug}`) : null;

    await prisma.shopAd.create({
      data: {
        id,
        listingId: listing.id,
        listingSlug: listing.slug,
        listingName: listing.name,
        headline,
        description,
        imageUrl: cleanImg,
        ctaLabel,
        ctaUrl: cleanCtaUrl,
        placement: d.placement,
        amountInr: d.amountInr,
        startsAt: d.startsAt || null,
        endsAt: d.endsAt || null,
        isActive: d.isActive,
        createdById: session.userId,
      },
    });

    if (d.inquiryId) {
      await prisma.adInquiry.updateMany({
        where: { id: d.inquiryId },
        data: { status: "approved_live" },
      });
    }

    await logAudit({
      actorId: session.userId,
      actorEmail: session.email,
      action: "ADMIN_SHOP_AD_CREATED",
      targetType: "shop_ad",
      targetId: id,
      details: { listingId: listing.id, listingName: listing.name, amountInr: d.amountInr },
    });

    return NextResponse.json({ ok: true, id }, { status: 201 });
  }

  const db = getSqliteDb();
  const listing = db
    .prepare("SELECT id, slug, name FROM directory_listings WHERE id = ?")
    .get(d.listingId);

  if (!listing) {
    return NextResponse.json({ error: "Selected shop listing not found." }, { status: 404 });
  }

  const cleanCtaUrl = d.ctaUrl ? safeUrl(d.ctaUrl, `/directory/${listing.slug}`) : null;

  db.prepare(`
    INSERT INTO shop_ads (
      id, listing_id, listing_slug, listing_name, headline, description, image_url,
      cta_label, cta_url, placement, amount_inr, starts_at, ends_at, is_active,
      created_by_id, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    String(listing.id),
    String(listing.slug),
    String(listing.name),
    headline,
    description,
    cleanImg,
    ctaLabel,
    cleanCtaUrl,
    d.placement,
    d.amountInr,
    d.startsAt || null,
    d.endsAt || null,
    d.isActive ? 1 : 0,
    session.userId,
    now,
    now
  );

  if (d.inquiryId) {
    db.prepare("UPDATE ad_inquiries SET status = 'approved_live' WHERE id = ?").run(d.inquiryId);
  }

  await logAudit({
    actorId: session.userId,
    actorEmail: session.email,
    action: "ADMIN_SHOP_AD_CREATED",
    targetType: "shop_ad",
    targetId: id,
    details: { listingId: listing.id, listingName: listing.name, amountInr: d.amountInr },
  });

  return NextResponse.json({ ok: true, id }, { status: 201 });
}

export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const parsed = PatchAdSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid ad update request." }, { status: 400 });
  }

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    if (parsed.data.action === "update_inquiry_status") {
      await prisma.adInquiry.updateMany({
        where: { id: parsed.data.id },
        data: { status: parsed.data.status },
      });
      return NextResponse.json({ ok: true });
    }

    const row = await prisma.shopAd.findUnique({ where: { id: parsed.data.id } });
    if (!row) {
      return NextResponse.json({ error: "Shop ad not found." }, { status: 404 });
    }

    const d = parsed.data;
    await prisma.shopAd.update({
      where: { id: parsed.data.id },
      data: {
        headline: d.headline !== undefined ? sanitizeText(d.headline, 140) : row.headline,
        description: d.description !== undefined ? sanitizeText(d.description, 500) : row.description,
        imageUrl: d.imageUrl !== undefined ? sanitizeImageUrl(d.imageUrl) : row.imageUrl,
        ctaLabel: d.ctaLabel !== undefined ? sanitizeText(d.ctaLabel, 40) : row.ctaLabel,
        ctaUrl:
          d.ctaUrl !== undefined
            ? d.ctaUrl
              ? safeUrl(d.ctaUrl, `/directory/${row.listingSlug}`)
              : null
            : row.ctaUrl,
        placement: d.placement ?? row.placement,
        amountInr: d.amountInr ?? row.amountInr,
        startsAt: d.startsAt !== undefined ? d.startsAt : row.startsAt,
        endsAt: d.endsAt !== undefined ? d.endsAt : row.endsAt,
        isActive: d.isActive !== undefined ? d.isActive : row.isActive,
      },
    });

    await logAudit({
      actorId: session.userId,
      actorEmail: session.email,
      action: "ADMIN_SHOP_AD_UPDATED",
      targetType: "shop_ad",
      targetId: parsed.data.id,
    });
    return NextResponse.json({ ok: true });
  }

  const db = getSqliteDb();
  const now = new Date().toISOString();

  if (parsed.data.action === "update_inquiry_status") {
    db.prepare("UPDATE ad_inquiries SET status = ? WHERE id = ?").run(
      parsed.data.status,
      parsed.data.id
    );
    return NextResponse.json({ ok: true });
  }

  const row = db.prepare("SELECT * FROM shop_ads WHERE id = ?").get(parsed.data.id);
  if (!row) {
    return NextResponse.json({ error: "Shop ad not found." }, { status: 404 });
  }

  const d = parsed.data;
  const nextHeadline = d.headline !== undefined ? sanitizeText(d.headline, 140) : String(row.headline);
  const nextDesc = d.description !== undefined ? sanitizeText(d.description, 500) : String(row.description);
  const nextImg = d.imageUrl !== undefined ? sanitizeImageUrl(d.imageUrl) : (row.image_url ? String(row.image_url) : null);
  const nextCtaLabel = d.ctaLabel !== undefined ? sanitizeText(d.ctaLabel, 40) : String(row.cta_label);
  const nextCtaUrl =
    d.ctaUrl !== undefined
      ? d.ctaUrl
        ? safeUrl(d.ctaUrl, `/directory/${row.listing_slug}`)
        : null
      : row.cta_url
        ? String(row.cta_url)
        : null;
  const nextPlacement = d.placement ?? String(row.placement);
  const nextAmount = d.amountInr ?? Number(row.amount_inr);
  const nextStarts = d.startsAt !== undefined ? d.startsAt : (row.starts_at ? String(row.starts_at) : null);
  const nextEnds = d.endsAt !== undefined ? d.endsAt : (row.ends_at ? String(row.ends_at) : null);
  const nextActive = d.isActive !== undefined ? (d.isActive ? 1 : 0) : Number(row.is_active);

  db.prepare(`
    UPDATE shop_ads
    SET headline = ?, description = ?, image_url = ?, cta_label = ?, cta_url = ?,
        placement = ?, amount_inr = ?, starts_at = ?, ends_at = ?, is_active = ?, updated_at = ?
    WHERE id = ?
  `).run(
    nextHeadline,
    nextDesc,
    nextImg,
    nextCtaLabel,
    nextCtaUrl,
    nextPlacement,
    nextAmount,
    nextStarts,
    nextEnds,
    nextActive,
    now,
    parsed.data.id
  );

  await logAudit({
    actorId: session.userId,
    actorEmail: session.email,
    action: "ADMIN_SHOP_AD_UPDATED",
    targetType: "shop_ad",
    targetId: parsed.data.id,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const session = await getSession();
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Ad id required." }, { status: 400 });
  }
  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    await prisma.shopAd.deleteMany({ where: { id } });
  } else {
    const db = getSqliteDb();
    db.prepare("DELETE FROM shop_ads WHERE id = ?").run(id);
  }
  await logAudit({
    actorId: session.userId,
    actorEmail: session.email,
    action: "ADMIN_SHOP_AD_DELETED",
    targetType: "shop_ad",
    targetId: id,
  });
  return NextResponse.json({ ok: true });
}
