import { NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";
import { getGlobalSettings, logAudit } from "@/lib/db/helpers";
import { getConfiguredDefaultImage } from "@/lib/db/media-helpers";
import { getApprovedMarketplaceItems } from "@/lib/db/public-queries";
import { getSession, randomId, sanitizeText, slugify } from "@/lib/security";

const MktSchema = z.object({
  title: z.string().min(3).max(160),
  description: z.string().min(10).max(2000),
  category: z.string().min(2).max(80),
  priceInr: z.number().finite().min(0).max(10_000_000),
  isNegotiable: z.boolean().default(true),
  condition: z.enum(["new", "like_new", "used", "refurbished"]).default("used"),
  location: z.string().min(2).max(160),
  sellerName: z.string().min(2).max(120),
  contactPhone: z.string().min(8).max(25),
  contactWhatsapp: z.string().max(25).optional(),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const category = (searchParams.get("category") || "").trim();

  const rows = await getApprovedMarketplaceItems();

  const items = rows.filter((m) => {
    if (category && category !== "All" && m.category !== category) return false;
    if (q) {
      return `${m.title} ${m.description} ${m.category} ${m.location}`.toLowerCase().includes(q);
    }
    return true;
  });

  return NextResponse.json({ items, total: items.length });
}

export async function POST(req: Request) {
  try {
    const parsed = MktSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid marketplace listing fields." }, { status: 400 });
    }

    const [session, settings, defaultImg] = await Promise.all([
      getSession(),
      getGlobalSettings(),
      getConfiguredDefaultImage("marketplace", parsed.data.category, "/images/chaliyam-market.jpg"),
    ]);

    const now = new Date();
    const id = randomId("mkt");
    const slug = `${slugify(parsed.data.title)}-${id.slice(-4)}`;
    const autoDeleteAtDate = new Date(
      now.getTime() + settings.autoDeleteUnapprovedDays * 86_400_000
    );

    const dataObj = {
      id,
      slug,
      sellerId: session?.userId || null,
      sellerName: sanitizeText(parsed.data.sellerName, 120),
      title: sanitizeText(parsed.data.title, 160),
      description: sanitizeText(parsed.data.description, 2000),
      category: sanitizeText(parsed.data.category, 80),
      priceInr: Math.round(parsed.data.priceInr),
      isNegotiable: parsed.data.isNegotiable,
      condition: parsed.data.condition,
      location: sanitizeText(parsed.data.location, 160),
      contactPhone: sanitizeText(parsed.data.contactPhone, 25),
      contactWhatsapp: parsed.data.contactWhatsapp
        ? sanitizeText(parsed.data.contactWhatsapp, 25)
        : null,
      images: [defaultImg],
      status: "pending_review",
    };

    if (isPostgresEnabled()) {
      const prisma = await getPrisma();
      await prisma.marketplaceItem.create({
        data: { ...dataObj, autoDeleteAt: autoDeleteAtDate },
      });
    } else {
      const db = getSqliteDb();
      db.prepare(`
        INSERT INTO marketplace_items (
          id, slug, seller_id, seller_name, title, description, category,
          price_inr, is_negotiable, condition, location, contact_phone,
          contact_whatsapp, images, status, auto_delete_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_review', ?, ?, ?)
      `).run(
        dataObj.id,
        dataObj.slug,
        dataObj.sellerId,
        dataObj.sellerName,
        dataObj.title,
        dataObj.description,
        dataObj.category,
        dataObj.priceInr,
        dataObj.isNegotiable ? 1 : 0,
        dataObj.condition,
        dataObj.location,
        dataObj.contactPhone,
        dataObj.contactWhatsapp,
        JSON.stringify(dataObj.images),
        autoDeleteAtDate.toISOString(),
        now.toISOString(),
        now.toISOString()
      );
    }

    await logAudit({
      actorId: session?.userId || null,
      action: "MARKETPLACE_SUBMITTED",
      targetType: "marketplace",
      targetId: id,
    });

    return NextResponse.json(
      { ok: true, id, status: "pending_review", message: "Listing submitted for strict Admin approval." },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Could not submit marketplace item." }, { status: 500 });
  }
}
