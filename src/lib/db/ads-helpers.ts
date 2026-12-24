import { getPrisma, isPostgresEnabled } from "./prisma";
import { getSqliteDb } from "./sqlite-engine";
import { toIso } from "./helpers";

export interface ShopAdDTO {
  id: string;
  listingId: string;
  listingSlug: string;
  listingName: string;
  headline: string;
  description: string;
  imageUrl: string | null;
  ctaLabel: string;
  ctaUrl: string | null;
  placement: string;
  amountInr: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  createdById: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdInquiryDTO {
  id: string;
  refCode: string;
  listingId: string | null;
  listingName: string;
  contactName: string | null;
  contactEmail: string | null;
  subjectLine: string;
  targetEmail: string;
  messageNote: string | null;
  status: string;
  createdById: string | null;
  createdAt: string;
}

export function mapShopAdRow(raw: unknown): ShopAdDTO {
  const r = raw as Record<string, unknown>;
  const img = r.imageUrl ?? r.image_url;
  const ctaUrl = r.ctaUrl ?? r.cta_url;
  const startsAt = r.startsAt ?? r.starts_at;
  const endsAt = r.endsAt ?? r.ends_at;
  const createdById = r.createdById ?? r.created_by_id;
  return {
    id: String(r.id),
    listingId: String(r.listingId ?? r.listing_id),
    listingSlug: String(r.listingSlug ?? r.listing_slug),
    listingName: String(r.listingName ?? r.listing_name),
    headline: String(r.headline),
    description: String(r.description),
    imageUrl: img ? String(img) : null,
    ctaLabel: String(r.ctaLabel ?? r.cta_label ?? "View Offer"),
    ctaUrl: ctaUrl ? String(ctaUrl) : null,
    placement: String(r.placement || "shop_and_directory"),
    amountInr: Number(r.amountInr ?? r.amount_inr ?? 0),
    startsAt: startsAt ? String(startsAt) : null,
    endsAt: endsAt ? String(endsAt) : null,
    isActive: Boolean(r.isActive ?? r.is_active),
    createdById: createdById ? String(createdById) : null,
    createdAt: toIso(r.createdAt ?? r.created_at),
    updatedAt: toIso(r.updatedAt ?? r.updated_at),
  };
}

export function mapAdInquiryRow(raw: unknown): AdInquiryDTO {
  const r = raw as Record<string, unknown>;
  const listingId = r.listingId ?? r.listing_id;
  const contactName = r.contactName ?? r.contact_name;
  const contactEmail = r.contactEmail ?? r.contact_email;
  const messageNote = r.messageNote ?? r.message_note;
  const createdById = r.createdById ?? r.created_by_id;
  return {
    id: String(r.id),
    refCode: String(r.refCode ?? r.ref_code),
    listingId: listingId ? String(listingId) : null,
    listingName: String(r.listingName ?? r.listing_name),
    contactName: contactName ? String(contactName) : null,
    contactEmail: contactEmail ? String(contactEmail) : null,
    subjectLine: String(r.subjectLine ?? r.subject_line),
    targetEmail: String(r.targetEmail ?? r.target_email),
    messageNote: messageNote ? String(messageNote) : null,
    status: String(r.status),
    createdById: createdById ? String(createdById) : null,
    createdAt: toIso(r.createdAt ?? r.created_at),
  };
}

function isWithinDateWindow(ad: ShopAdDTO): boolean {
  const today = new Date().toISOString().slice(0, 10);
  if (ad.startsAt && ad.startsAt.slice(0, 10) > today) return false;
  if (ad.endsAt && ad.endsAt.slice(0, 10) < today) return false;
  return true;
}

export async function getShopAds(activeOnly = false): Promise<ShopAdDTO[]> {
  let rows: ShopAdDTO[];
  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const pgRows = await prisma.shopAd.findMany({
      orderBy: [{ isActive: "desc" }, { updatedAt: "desc" }],
    });
    rows = pgRows.map(mapShopAdRow);
  } else {
    const db = getSqliteDb();
    rows = db
      .prepare("SELECT * FROM shop_ads ORDER BY is_active DESC, updated_at DESC")
      .all()
      .map(mapShopAdRow);
  }
  return activeOnly ? rows.filter((a) => a.isActive && isWithinDateWindow(a)) : rows;
}

export async function getActiveAdForListing(listingId: string): Promise<ShopAdDTO | null> {
  const ads = await getShopAds(true);
  return ads.find((a) => a.listingId === listingId) || null;
}

export async function getActiveFeaturedAds(
  scope: "directory" | "homepage"
): Promise<ShopAdDTO[]> {
  const ads = await getShopAds(true);
  if (scope === "homepage") {
    return ads.filter((a) => a.placement === "homepage_featured" || a.placement === "shop_and_directory");
  }
  return ads.filter((a) => a.placement === "shop_and_directory" || a.placement === "homepage_featured");
}

export async function getAdInquiries(): Promise<AdInquiryDTO[]> {
  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const rows = await prisma.adInquiry.findMany({
      orderBy: { createdAt: "desc" },
      take: 60,
    });
    return rows.map(mapAdInquiryRow);
  }

  const db = getSqliteDb();
  return db
    .prepare("SELECT * FROM ad_inquiries ORDER BY created_at DESC LIMIT 60")
    .all()
    .map(mapAdInquiryRow);
}
