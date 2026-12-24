import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getDirectorySeedWithMaps,
  SEED_COMMUNITIES,
  SEED_MARKETPLACE,
  SEED_RENTALS,
  SEED_TOURISM,
} from "@/data/chaliyam-seed";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb, safeJsonParse } from "@/lib/db/sqlite-engine";
import { logAudit } from "@/lib/db/helpers";
import {
  getCategoryConfigs,
  getConfiguredDefaultImage,
  getDefaultSlotFallback,
  getMediaAssets,
  getSiteMediaSlots,
} from "@/lib/db/media-helpers";
import { DEFAULT_CATEGORY_CONFIGS, type CategoryScope } from "@/lib/media-defaults";
import { getSession, isAdminRole, sanitizeImageUrl, sanitizeText } from "@/lib/security";

const EntityTypeEnum = z.enum([
  "directory",
  "marketplace",
  "rental",
  "tourism",
  "community",
  "person",
  "freelance",
]);

type EntityType = z.infer<typeof EntityTypeEnum>;

const ActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update_item_images"),
    entityType: EntityTypeEnum,
    id: z.string().min(1),
    mainImage: z.string().nullable().optional(),
    galleryImages: z.array(z.string()).optional(),
    images: z.array(z.string()).optional(),
    imageUrl: z.string().nullable().optional(),
    avatarUrl: z.string().nullable().optional(),
  }),
  z.object({
    action: z.literal("restore_item_default"),
    entityType: EntityTypeEnum,
    id: z.string().min(1),
  }),
  z.object({
    action: z.literal("swap_between_items"),
    source: z.object({ entityType: EntityTypeEnum, id: z.string().min(1) }),
    target: z.object({ entityType: EntityTypeEnum, id: z.string().min(1) }),
  }),
  z.object({
    action: z.literal("update_category"),
    id: z.string().min(1),
    label: z.string().min(1).max(120).optional(),
    iconName: z.string().max(80).nullable().optional(),
    iconImageUrl: z.string().nullable().optional(),
    defaultImageUrl: z.string().nullable().optional(),
    applyCoverToItems: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("restore_category_default"),
    id: z.string().min(1),
  }),
  z.object({
    action: z.literal("swap_categories"),
    sourceId: z.string().min(1),
    targetId: z.string().min(1),
    swapMode: z.enum(["icons", "images", "both"]).default("both"),
  }),
  z.object({
    action: z.literal("update_site_slot"),
    id: z.string().min(1),
    imageUrl: z.string().nullable().optional(),
    iconName: z.string().max(80).nullable().optional(),
    altText: z.string().max(260).optional(),
  }),
  z.object({
    action: z.literal("restore_site_slot_default"),
    id: z.string().min(1),
  }),
  z.object({
    action: z.literal("swap_site_slots"),
    sourceId: z.string().min(1),
    targetId: z.string().min(1),
  }),
]);

function cleanUrlList(urls: string[] | undefined): string[] {
  if (!urls) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of urls) {
    const clean = sanitizeImageUrl(raw);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

interface EntityMediaState {
  primary: string | null;
  list: string[];
  categoryKey: string;
  slug: string;
}

async function getEntityMedia(entityType: EntityType, id: string): Promise<EntityMediaState | null> {
  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    switch (entityType) {
      case "directory": {
        const r = await prisma.directoryListing.findUnique({
          where: { id },
          select: { slug: true, category: true, mainImage: true, galleryImages: true },
        });
        if (!r) return null;
        return {
          primary: r.mainImage,
          list: safeJsonParse<string[]>(r.galleryImages, []),
          categoryKey: r.category,
          slug: r.slug,
        };
      }
      case "marketplace": {
        const r = await prisma.marketplaceItem.findUnique({
          where: { id },
          select: { slug: true, category: true, images: true },
        });
        if (!r) return null;
        const list = safeJsonParse<string[]>(r.images, []);
        return { primary: list[0] || null, list, categoryKey: r.category, slug: r.slug };
      }
      case "rental": {
        const r = await prisma.rentalListing.findUnique({
          where: { id },
          select: { slug: true, category: true, images: true },
        });
        if (!r) return null;
        const list = safeJsonParse<string[]>(r.images, []);
        return { primary: list[0] || null, list, categoryKey: r.category, slug: r.slug };
      }
      case "tourism": {
        const r = await prisma.tourismSpot.findUnique({
          where: { id },
          select: { slug: true, spotType: true, imageUrl: true, galleryImages: true },
        });
        if (!r) return null;
        return {
          primary: r.imageUrl,
          list: safeJsonParse<string[]>(r.galleryImages, []),
          categoryKey: r.spotType,
          slug: r.slug,
        };
      }
      case "community": {
        const r = await prisma.community.findUnique({
          where: { id },
          select: { slug: true, category: true, imageUrl: true, galleryImages: true },
        });
        if (!r) return null;
        return {
          primary: r.imageUrl,
          list: safeJsonParse<string[]>(r.galleryImages, []),
          categoryKey: r.category,
          slug: r.slug,
        };
      }
      case "person": {
        const r = await prisma.user.findUnique({
          where: { id },
          select: { avatarUrl: true, prominentCategory: true },
        });
        if (!r) return null;
        return {
          primary: r.avatarUrl,
          list: r.avatarUrl ? [r.avatarUrl] : [],
          categoryKey: r.prominentCategory || "",
          slug: id,
        };
      }
      case "freelance": {
        const r = await prisma.freelanceService.findUnique({
          where: { id },
          select: { imageUrl: true, category: true },
        });
        if (!r) return null;
        return {
          primary: r.imageUrl,
          list: r.imageUrl ? [r.imageUrl] : [],
          categoryKey: r.category,
          slug: id,
        };
      }
    }
  }

  const db = getSqliteDb();
  switch (entityType) {
    case "directory": {
      const r = db
        .prepare("SELECT slug, category, main_image, gallery_images FROM directory_listings WHERE id = ?")
        .get(id);
      if (!r) return null;
      return {
        primary: r.main_image ? String(r.main_image) : null,
        list: safeJsonParse<string[]>(r.gallery_images, []),
        categoryKey: String(r.category || ""),
        slug: String(r.slug || ""),
      };
    }
    case "marketplace": {
      const r = db.prepare("SELECT slug, category, images FROM marketplace_items WHERE id = ?").get(id);
      if (!r) return null;
      const list = safeJsonParse<string[]>(r.images, []);
      return { primary: list[0] || null, list, categoryKey: String(r.category || ""), slug: String(r.slug || "") };
    }
    case "rental": {
      const r = db.prepare("SELECT slug, category, images FROM rental_listings WHERE id = ?").get(id);
      if (!r) return null;
      const list = safeJsonParse<string[]>(r.images, []);
      return { primary: list[0] || null, list, categoryKey: String(r.category || ""), slug: String(r.slug || "") };
    }
    case "tourism": {
      const r = db
        .prepare("SELECT slug, spot_type, image_url, gallery_images FROM tourism_spots WHERE id = ?")
        .get(id);
      if (!r) return null;
      return {
        primary: r.image_url ? String(r.image_url) : null,
        list: safeJsonParse<string[]>(r.gallery_images, []),
        categoryKey: String(r.spot_type || ""),
        slug: String(r.slug || ""),
      };
    }
    case "community": {
      const r = db
        .prepare("SELECT slug, category, image_url, gallery_images FROM communities WHERE id = ?")
        .get(id);
      if (!r) return null;
      return {
        primary: r.image_url ? String(r.image_url) : null,
        list: safeJsonParse<string[]>(r.gallery_images, []),
        categoryKey: String(r.category || ""),
        slug: String(r.slug || ""),
      };
    }
    case "person": {
      const r = db.prepare("SELECT avatar_url, prominent_category FROM users WHERE id = ?").get(id);
      if (!r) return null;
      const primary = r.avatar_url ? String(r.avatar_url) : null;
      return {
        primary,
        list: primary ? [primary] : [],
        categoryKey: r.prominent_category ? String(r.prominent_category) : "",
        slug: id,
      };
    }
    case "freelance": {
      const r = db.prepare("SELECT image_url, category FROM freelance_services WHERE id = ?").get(id);
      if (!r) return null;
      const primary = r.image_url ? String(r.image_url) : null;
      return {
        primary,
        list: primary ? [primary] : [],
        categoryKey: String(r.category || ""),
        slug: id,
      };
    }
  }
}

async function writeEntityMedia(
  entityType: EntityType,
  id: string,
  primary: string | null,
  list: string[],
  now: string
): Promise<void> {
  const cleanPrimary = sanitizeImageUrl(primary);
  const cleanList = cleanUrlList(list);

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    switch (entityType) {
      case "directory":
        await prisma.directoryListing.update({
          where: { id },
          data: { mainImage: cleanPrimary, galleryImages: cleanList },
        });
        return;
      case "marketplace":
        await prisma.marketplaceItem.update({
          where: { id },
          data: { images: cleanList },
        });
        return;
      case "rental":
        await prisma.rentalListing.update({
          where: { id },
          data: { images: cleanList },
        });
        return;
      case "tourism":
        await prisma.tourismSpot.update({
          where: { id },
          data: { imageUrl: cleanPrimary, galleryImages: cleanList },
        });
        return;
      case "community":
        await prisma.community.update({
          where: { id },
          data: { imageUrl: cleanPrimary, galleryImages: cleanList },
        });
        return;
      case "person":
        await prisma.user.update({
          where: { id },
          data: { avatarUrl: cleanPrimary },
        });
        return;
      case "freelance":
        await prisma.freelanceService.update({
          where: { id },
          data: { imageUrl: cleanPrimary },
        });
        return;
    }
  }

  const db = getSqliteDb();
  switch (entityType) {
    case "directory":
      db.prepare(
        "UPDATE directory_listings SET main_image = ?, gallery_images = ?, updated_at = ? WHERE id = ?"
      ).run(cleanPrimary, JSON.stringify(cleanList), now, id);
      break;
    case "marketplace":
      db.prepare("UPDATE marketplace_items SET images = ?, updated_at = ? WHERE id = ?").run(
        JSON.stringify(cleanList),
        now,
        id
      );
      break;
    case "rental":
      db.prepare("UPDATE rental_listings SET images = ?, updated_at = ? WHERE id = ?").run(
        JSON.stringify(cleanList),
        now,
        id
      );
      break;
    case "tourism":
      db.prepare(
        "UPDATE tourism_spots SET image_url = ?, gallery_images = ?, updated_at = ? WHERE id = ?"
      ).run(cleanPrimary, JSON.stringify(cleanList), now, id);
      break;
    case "community":
      db.prepare(
        "UPDATE communities SET image_url = ?, gallery_images = ?, updated_at = ? WHERE id = ?"
      ).run(cleanPrimary, JSON.stringify(cleanList), now, id);
      break;
    case "person":
      db.prepare("UPDATE users SET avatar_url = ?, updated_at = ? WHERE id = ?").run(
        cleanPrimary,
        now,
        id
      );
      break;
    case "freelance":
      db.prepare("UPDATE freelance_services SET image_url = ?, updated_at = ? WHERE id = ?").run(
        cleanPrimary,
        now,
        id
      );
      break;
  }
}

function replacePrimaryInList(currentList: string[], nextPrimary: string | null): string[] {
  if (!nextPrimary) {
    return currentList.slice(1);
  }
  const rest = currentList.filter((u) => u !== nextPrimary);
  return [nextPrimary, ...rest];
}

export async function GET() {
  const session = await getSession();
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Super Admin or Admin privileges required." }, { status: 403 });
  }

  const [categories, siteSlots, mediaLibrary] = await Promise.all([
    getCategoryConfigs(),
    getSiteMediaSlots(),
    getMediaAssets(),
  ]);

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const [dirRaw, mktRaw, renRaw, tourRaw, commRaw, pplRaw, freeRaw] = await Promise.all([
      prisma.directoryListing.findMany({
        select: { id: true, slug: true, name: true, category: true, status: true, mainImage: true, galleryImages: true },
        orderBy: [{ isFeatured: "desc" }, { name: "asc" }],
      }),
      prisma.marketplaceItem.findMany({
        select: { id: true, slug: true, title: true, category: true, sellerName: true, status: true, images: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.rentalListing.findMany({
        select: { id: true, slug: true, title: true, category: true, ownerName: true, status: true, images: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.tourismSpot.findMany({
        select: { id: true, slug: true, name: true, spotType: true, status: true, imageUrl: true, galleryImages: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.community.findMany({
        select: { id: true, slug: true, name: true, category: true, wardOrArea: true, status: true, imageUrl: true, galleryImages: true },
        orderBy: { name: "asc" },
      }),
      prisma.user.findMany({
        select: { id: true, fullName: true, email: true, role: true, isProminent: true, prominentTitle: true, prominentCategory: true, status: true, avatarUrl: true },
        orderBy: [{ isProminent: "desc" }, { fullName: "asc" }],
      }),
      prisma.freelanceService.findMany({
        select: { id: true, title: true, category: true, status: true, imageUrl: true, user: { select: { fullName: true } } },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return NextResponse.json({
      directory: dirRaw.map((r) => ({
        id: r.id,
        slug: r.slug,
        name: r.name,
        category: r.category,
        status: r.status,
        mainImage: r.mainImage,
        galleryImages: safeJsonParse<string[]>(r.galleryImages, []),
      })),
      marketplace: mktRaw.map((r) => ({
        id: r.id,
        slug: r.slug,
        title: r.title,
        category: r.category,
        subtitle: r.sellerName,
        status: r.status,
        images: safeJsonParse<string[]>(r.images, []),
      })),
      rentals: renRaw.map((r) => ({
        id: r.id,
        slug: r.slug,
        title: r.title,
        category: r.category,
        subtitle: r.ownerName,
        status: r.status,
        images: safeJsonParse<string[]>(r.images, []),
      })),
      tourism: tourRaw.map((r) => ({
        id: r.id,
        slug: r.slug,
        name: r.name,
        spotType: r.spotType,
        status: r.status,
        imageUrl: r.imageUrl,
        galleryImages: safeJsonParse<string[]>(r.galleryImages, []),
      })),
      community: commRaw.map((r) => ({
        id: r.id,
        slug: r.slug,
        name: r.name,
        category: r.category,
        subtitle: r.wardOrArea,
        status: r.status,
        imageUrl: r.imageUrl,
        galleryImages: safeJsonParse<string[]>(r.galleryImages, []),
      })),
      people: pplRaw,
      freelance: freeRaw.map((r) => ({
        id: r.id,
        title: r.title,
        category: r.category,
        userName: r.user?.fullName || "Member",
        status: r.status,
        imageUrl: r.imageUrl,
      })),
      categories,
      siteSlots,
      mediaLibrary,
    });
  }

  const db = getSqliteDb();

  const directory = db
    .prepare(
      "SELECT id, slug, name, category, status, main_image, gallery_images FROM directory_listings ORDER BY is_featured DESC, name ASC"
    )
    .all()
    .map((r) => ({
      id: String(r.id),
      slug: String(r.slug),
      name: String(r.name),
      category: String(r.category),
      status: String(r.status),
      mainImage: r.main_image ? String(r.main_image) : null,
      galleryImages: safeJsonParse<string[]>(r.gallery_images, []),
    }));

  const marketplace = db
    .prepare("SELECT id, slug, title, category, seller_name, status, images FROM marketplace_items ORDER BY created_at DESC")
    .all()
    .map((r) => ({
      id: String(r.id),
      slug: String(r.slug),
      title: String(r.title),
      category: String(r.category),
      subtitle: String(r.seller_name),
      status: String(r.status),
      images: safeJsonParse<string[]>(r.images, []),
    }));

  const rentals = db
    .prepare("SELECT id, slug, title, category, owner_name, status, images FROM rental_listings ORDER BY created_at DESC")
    .all()
    .map((r) => ({
      id: String(r.id),
      slug: String(r.slug),
      title: String(r.title),
      category: String(r.category),
      subtitle: String(r.owner_name),
      status: String(r.status),
      images: safeJsonParse<string[]>(r.images, []),
    }));

  const tourism = db
    .prepare("SELECT id, slug, name, spot_type, status, image_url, gallery_images FROM tourism_spots ORDER BY created_at DESC")
    .all()
    .map((r) => ({
      id: String(r.id),
      slug: String(r.slug),
      name: String(r.name),
      spotType: String(r.spot_type),
      status: String(r.status),
      imageUrl: r.image_url ? String(r.image_url) : null,
      galleryImages: safeJsonParse<string[]>(r.gallery_images, []),
    }));

  const community = db
    .prepare("SELECT id, slug, name, category, ward_or_area, status, image_url, gallery_images FROM communities ORDER BY name ASC")
    .all()
    .map((r) => ({
      id: String(r.id),
      slug: String(r.slug),
      name: String(r.name),
      category: String(r.category),
      subtitle: String(r.ward_or_area),
      status: String(r.status),
      imageUrl: r.image_url ? String(r.image_url) : null,
      galleryImages: safeJsonParse<string[]>(r.gallery_images, []),
    }));

  const people = db
    .prepare(
      "SELECT id, full_name, email, role, is_prominent, prominent_title, prominent_category, status, avatar_url FROM users ORDER BY is_prominent DESC, full_name ASC"
    )
    .all()
    .map((r) => ({
      id: String(r.id),
      fullName: String(r.full_name),
      email: String(r.email),
      role: String(r.role),
      isProminent: Boolean(r.is_prominent),
      prominentTitle: r.prominent_title ? String(r.prominent_title) : null,
      prominentCategory: r.prominent_category ? String(r.prominent_category) : null,
      status: String(r.status),
      avatarUrl: r.avatar_url ? String(r.avatar_url) : null,
    }));

  const freelance = db
    .prepare(`
      SELECT f.id, f.title, f.category, f.status, f.image_url, u.full_name as user_name
      FROM freelance_services f
      LEFT JOIN users u ON u.id = f.user_id
      ORDER BY f.created_at DESC
    `)
    .all()
    .map((r) => ({
      id: String(r.id),
      title: String(r.title),
      category: String(r.category),
      userName: String(r.user_name || "Member"),
      status: String(r.status),
      imageUrl: r.image_url ? String(r.image_url) : null,
    }));

  return NextResponse.json({
    directory,
    marketplace,
    rentals,
    tourism,
    community,
    people,
    freelance,
    categories,
    siteSlots,
    mediaLibrary,
  });
}

async function handleMutation(req: Request) {
  const session = await getSession();
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Super Admin or Admin privileges required." }, { status: 403 });
  }

  const parsed = ActionSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid media update request.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const now = new Date().toISOString();
  const payload = parsed.data;

  switch (payload.action) {
    case "update_item_images": {
      const existing = await getEntityMedia(payload.entityType, payload.id);
      if (!existing) {
        return NextResponse.json({ error: "Record not found." }, { status: 404 });
      }
      if (payload.entityType === "directory") {
        const gallery =
          payload.galleryImages !== undefined
            ? cleanUrlList(payload.galleryImages)
            : existing.list;
        const main =
          payload.mainImage !== undefined
            ? sanitizeImageUrl(payload.mainImage)
            : gallery[0] || null;
        await writeEntityMedia("directory", payload.id, main, gallery, now);
      } else if (payload.entityType === "marketplace" || payload.entityType === "rental") {
        const list = cleanUrlList(payload.images);
        await writeEntityMedia(payload.entityType, payload.id, list[0] || null, list, now);
      } else if (payload.entityType === "tourism" || payload.entityType === "community") {
        const gallery =
          payload.galleryImages !== undefined
            ? cleanUrlList(payload.galleryImages)
            : existing.list;
        const img =
          payload.imageUrl !== undefined
            ? sanitizeImageUrl(payload.imageUrl)
            : gallery[0] || null;
        await writeEntityMedia(payload.entityType, payload.id, img, gallery, now);
      } else if (payload.entityType === "person") {
        const avatar = sanitizeImageUrl(payload.avatarUrl);
        await writeEntityMedia("person", payload.id, avatar, avatar ? [avatar] : [], now);
      } else if (payload.entityType === "freelance") {
        const img = sanitizeImageUrl(payload.imageUrl);
        await writeEntityMedia("freelance", payload.id, img, img ? [img] : [], now);
      }

      await logAudit({
        actorId: session.userId,
        actorEmail: session.email,
        action: "ADMIN_ITEM_IMAGES_UPDATED",
        targetType: payload.entityType,
        targetId: payload.id,
      });
      return NextResponse.json({ ok: true });
    }

    case "restore_item_default": {
      const existing = await getEntityMedia(payload.entityType, payload.id);
      if (!existing) {
        return NextResponse.json({ error: "Record not found." }, { status: 404 });
      }
      if (payload.entityType === "directory") {
        const seed = getDirectorySeedWithMaps().find((d) => d.slug === existing.slug);
        const def =
          seed?.mainImage ||
          (await getConfiguredDefaultImage("directory", existing.categoryKey, "/images/chaliyam-hero.jpg"));
        await writeEntityMedia("directory", payload.id, def, [def], now);
      } else if (payload.entityType === "marketplace") {
        const seed = SEED_MARKETPLACE.find((m) => m.id === payload.id || m.slug === existing.slug);
        const imgs = seed?.images?.length
          ? seed.images
          : [await getConfiguredDefaultImage("marketplace", existing.categoryKey, "/images/chaliyam-market.jpg")];
        await writeEntityMedia("marketplace", payload.id, imgs[0] || null, imgs, now);
      } else if (payload.entityType === "rental") {
        const seed = SEED_RENTALS.find((r) => r.id === payload.id || r.slug === existing.slug);
        const imgs = seed?.images?.length
          ? seed.images
          : [await getConfiguredDefaultImage("rentals", existing.categoryKey, "/images/chaliyam-transport.jpg")];
        await writeEntityMedia("rental", payload.id, imgs[0] || null, imgs, now);
      } else if (payload.entityType === "tourism") {
        const seed = SEED_TOURISM.find((t) => t.id === payload.id || t.slug === existing.slug);
        const def =
          seed?.imageUrl ||
          (await getConfiguredDefaultImage("tourism", existing.categoryKey, "/images/chaliyam-garden.jpg"));
        await writeEntityMedia("tourism", payload.id, def, [def], now);
      } else if (payload.entityType === "community") {
        const seed = SEED_COMMUNITIES.find((c) => c.id === payload.id || c.slug === existing.slug);
        const def =
          seed?.imageUrl ||
          (await getConfiguredDefaultImage("community", existing.categoryKey, "/images/chaliyam-heritage.jpg"));
        await writeEntityMedia("community", payload.id, def, [def], now);
      } else if (payload.entityType === "person") {
        await writeEntityMedia("person", payload.id, null, [], now);
      } else if (payload.entityType === "freelance") {
        const def = await getConfiguredDefaultImage("people", existing.categoryKey, "");
        await writeEntityMedia("freelance", payload.id, def || null, def ? [def] : [], now);
      }

      await logAudit({
        actorId: session.userId,
        actorEmail: session.email,
        action: "ADMIN_ITEM_IMAGES_RESTORED",
        targetType: payload.entityType,
        targetId: payload.id,
      });
      return NextResponse.json({ ok: true });
    }

    case "swap_between_items": {
      const src = await getEntityMedia(payload.source.entityType, payload.source.id);
      const tgt = await getEntityMedia(payload.target.entityType, payload.target.id);
      if (!src || !tgt) {
        return NextResponse.json({ error: "Source or target item not found." }, { status: 404 });
      }

      if (payload.source.entityType === payload.target.entityType) {
        await writeEntityMedia(payload.source.entityType, payload.source.id, tgt.primary, tgt.list, now);
        await writeEntityMedia(payload.target.entityType, payload.target.id, src.primary, src.list, now);
      } else {
        const nextSrcList = replacePrimaryInList(src.list, tgt.primary);
        const nextTgtList = replacePrimaryInList(tgt.list, src.primary);
        await writeEntityMedia(payload.source.entityType, payload.source.id, tgt.primary, nextSrcList, now);
        await writeEntityMedia(payload.target.entityType, payload.target.id, src.primary, nextTgtList, now);
      }

      await logAudit({
        actorId: session.userId,
        actorEmail: session.email,
        action: "ADMIN_ITEM_IMAGES_SWAPPED",
        targetType: `${payload.source.entityType}:${payload.target.entityType}`,
        targetId: `${payload.source.id}<->${payload.target.id}`,
      });
      return NextResponse.json({ ok: true });
    }

    case "update_category": {
      let scopeKey: { scope: CategoryScope; key: string } | null = null;
      let nextIconName: string | null = null;
      let nextIconImg: string | null = null;

      if (isPostgresEnabled()) {
        const prisma = await getPrisma();
        const row = await prisma.categoryConfig.findUnique({ where: { id: payload.id } });
        if (!row) {
          return NextResponse.json({ error: "Category not found." }, { status: 404 });
        }
        const nextLabel = payload.label ? sanitizeText(payload.label, 120) : row.label;
        nextIconName =
          payload.iconName !== undefined
            ? payload.iconName
              ? sanitizeText(payload.iconName, 80)
              : null
            : row.iconName;
        nextIconImg =
          payload.iconImageUrl !== undefined
            ? sanitizeImageUrl(payload.iconImageUrl)
            : row.iconImageUrl;
        const nextDefaultImg =
          payload.defaultImageUrl !== undefined
            ? sanitizeImageUrl(payload.defaultImageUrl)
            : row.defaultImageUrl;

        await prisma.categoryConfig.update({
          where: { id: payload.id },
          data: {
            label: nextLabel,
            iconName: nextIconName,
            iconImageUrl: nextIconImg,
            defaultImageUrl: nextDefaultImg,
          },
        });

        const scope = row.scope as CategoryScope;
        const key = row.key;
        scopeKey = { scope, key };

        if (payload.applyCoverToItems && nextDefaultImg) {
          if (scope === "directory") {
            await prisma.directoryListing.updateMany({
              where: { category: key },
              data: { mainImage: nextDefaultImg, galleryImages: [nextDefaultImg] },
            });
          } else if (scope === "marketplace") {
            await prisma.marketplaceItem.updateMany({
              where: { category: key },
              data: { images: [nextDefaultImg] },
            });
          } else if (scope === "rentals") {
            await prisma.rentalListing.updateMany({
              where: { category: key },
              data: { images: [nextDefaultImg] },
            });
          } else if (scope === "tourism") {
            await prisma.tourismSpot.updateMany({
              where: { spotType: key },
              data: { imageUrl: nextDefaultImg, galleryImages: [nextDefaultImg] },
            });
          } else if (scope === "community") {
            await prisma.community.updateMany({
              where: { category: key },
              data: { imageUrl: nextDefaultImg, galleryImages: [nextDefaultImg] },
            });
          }
        }
      } else {
        const db = getSqliteDb();
        const row = db.prepare("SELECT * FROM category_configs WHERE id = ?").get(payload.id);
        if (!row) {
          return NextResponse.json({ error: "Category not found." }, { status: 404 });
        }
        const nextLabel = payload.label ? sanitizeText(payload.label, 120) : String(row.label);
        nextIconName =
          payload.iconName !== undefined
            ? payload.iconName
              ? sanitizeText(payload.iconName, 80)
              : null
            : row.icon_name
              ? String(row.icon_name)
              : null;
        nextIconImg =
          payload.iconImageUrl !== undefined
            ? sanitizeImageUrl(payload.iconImageUrl)
            : row.icon_image_url
              ? String(row.icon_image_url)
              : null;
        const nextDefaultImg =
          payload.defaultImageUrl !== undefined
            ? sanitizeImageUrl(payload.defaultImageUrl)
            : row.default_image_url
              ? String(row.default_image_url)
              : null;

        db.prepare(`
          UPDATE category_configs
          SET label = ?, icon_name = ?, icon_image_url = ?, default_image_url = ?, updated_at = ?
          WHERE id = ?
        `).run(nextLabel, nextIconName, nextIconImg, nextDefaultImg, now, payload.id);

        const scope = String(row.scope) as CategoryScope;
        const key = String(row.key);
        scopeKey = { scope, key };

        if (payload.applyCoverToItems && nextDefaultImg) {
          if (scope === "directory") {
            db.prepare(
              "UPDATE directory_listings SET main_image = ?, gallery_images = ?, updated_at = ? WHERE category = ?"
            ).run(nextDefaultImg, JSON.stringify([nextDefaultImg]), now, key);
          } else if (scope === "marketplace") {
            db.prepare("UPDATE marketplace_items SET images = ?, updated_at = ? WHERE category = ?").run(
              JSON.stringify([nextDefaultImg]),
              now,
              key
            );
          } else if (scope === "rentals") {
            db.prepare("UPDATE rental_listings SET images = ?, updated_at = ? WHERE category = ?").run(
              JSON.stringify([nextDefaultImg]),
              now,
              key
            );
          } else if (scope === "tourism") {
            db.prepare(
              "UPDATE tourism_spots SET image_url = ?, gallery_images = ?, updated_at = ? WHERE spot_type = ?"
            ).run(nextDefaultImg, JSON.stringify([nextDefaultImg]), now, key);
          } else if (scope === "community") {
            db.prepare(
              "UPDATE communities SET image_url = ?, gallery_images = ?, updated_at = ? WHERE category = ?"
            ).run(nextDefaultImg, JSON.stringify([nextDefaultImg]), now, key);
          }
        }
      }

      await logAudit({
        actorId: session.userId,
        actorEmail: session.email,
        action: "ADMIN_CATEGORY_ICON_UPDATED",
        targetType: "category_config",
        targetId: payload.id,
        details: { scope: scopeKey.scope, key: scopeKey.key, iconName: nextIconName, iconImageUrl: nextIconImg },
      });
      return NextResponse.json({ ok: true });
    }

    case "restore_category_default": {
      const def = DEFAULT_CATEGORY_CONFIGS.find((c) => c.id === payload.id);
      if (!def) {
        return NextResponse.json({ error: "Default category config not found." }, { status: 404 });
      }
      if (isPostgresEnabled()) {
        const prisma = await getPrisma();
        await prisma.categoryConfig.update({
          where: { id: payload.id },
          data: {
            label: def.label,
            iconName: def.iconName,
            iconImageUrl: def.iconImageUrl,
            defaultImageUrl: def.defaultImageUrl,
          },
        });
      } else {
        const db = getSqliteDb();
        db.prepare(`
          UPDATE category_configs
          SET label = ?, icon_name = ?, icon_image_url = ?, default_image_url = ?, updated_at = ?
          WHERE id = ?
        `).run(def.label, def.iconName, def.iconImageUrl, def.defaultImageUrl, now, payload.id);
      }

      await logAudit({
        actorId: session.userId,
        actorEmail: session.email,
        action: "ADMIN_CATEGORY_RESTORED",
        targetType: "category_config",
        targetId: payload.id,
      });
      return NextResponse.json({ ok: true });
    }

    case "swap_categories": {
      const swapIcons = payload.swapMode === "icons" || payload.swapMode === "both";
      const swapImgs = payload.swapMode === "images" || payload.swapMode === "both";

      if (isPostgresEnabled()) {
        const prisma = await getPrisma();
        const [src, tgt] = await Promise.all([
          prisma.categoryConfig.findUnique({ where: { id: payload.sourceId } }),
          prisma.categoryConfig.findUnique({ where: { id: payload.targetId } }),
        ]);
        if (!src || !tgt) {
          return NextResponse.json({ error: "Source or target category not found." }, { status: 404 });
        }
        await prisma.$transaction([
          prisma.categoryConfig.update({
            where: { id: payload.sourceId },
            data: {
              iconName: swapIcons ? tgt.iconName : src.iconName,
              iconImageUrl: swapIcons ? tgt.iconImageUrl : src.iconImageUrl,
              defaultImageUrl: swapImgs ? tgt.defaultImageUrl : src.defaultImageUrl,
            },
          }),
          prisma.categoryConfig.update({
            where: { id: payload.targetId },
            data: {
              iconName: swapIcons ? src.iconName : tgt.iconName,
              iconImageUrl: swapIcons ? src.iconImageUrl : tgt.iconImageUrl,
              defaultImageUrl: swapImgs ? src.defaultImageUrl : tgt.defaultImageUrl,
            },
          }),
        ]);
      } else {
        const db = getSqliteDb();
        const src = db.prepare("SELECT * FROM category_configs WHERE id = ?").get(payload.sourceId);
        const tgt = db.prepare("SELECT * FROM category_configs WHERE id = ?").get(payload.targetId);
        if (!src || !tgt) {
          return NextResponse.json({ error: "Source or target category not found." }, { status: 404 });
        }
        const upd = db.prepare(`
          UPDATE category_configs
          SET icon_name = ?, icon_image_url = ?, default_image_url = ?, updated_at = ?
          WHERE id = ?
        `);
        upd.run(
          swapIcons ? tgt.icon_name : src.icon_name,
          swapIcons ? tgt.icon_image_url : src.icon_image_url,
          swapImgs ? tgt.default_image_url : src.default_image_url,
          now,
          payload.sourceId
        );
        upd.run(
          swapIcons ? src.icon_name : tgt.icon_name,
          swapIcons ? src.icon_image_url : tgt.icon_image_url,
          swapImgs ? src.default_image_url : tgt.default_image_url,
          now,
          payload.targetId
        );
      }

      await logAudit({
        actorId: session.userId,
        actorEmail: session.email,
        action: "ADMIN_CATEGORIES_SWAPPED",
        targetType: "category_config",
        targetId: `${payload.sourceId}<->${payload.targetId}`,
        details: { swapMode: payload.swapMode },
      });
      return NextResponse.json({ ok: true });
    }

    case "update_site_slot": {
      let slotKey = "";
      if (isPostgresEnabled()) {
        const prisma = await getPrisma();
        const row = await prisma.siteMediaSlot.findUnique({ where: { id: payload.id } });
        if (!row) {
          return NextResponse.json({ error: "Site media slot not found." }, { status: 404 });
        }
        slotKey = row.slotKey;
        await prisma.siteMediaSlot.update({
          where: { id: payload.id },
          data: {
            imageUrl: payload.imageUrl !== undefined ? sanitizeImageUrl(payload.imageUrl) : row.imageUrl,
            iconName:
              payload.iconName !== undefined
                ? payload.iconName
                  ? sanitizeText(payload.iconName, 80)
                  : null
                : row.iconName,
            altText: payload.altText !== undefined ? sanitizeText(payload.altText, 260) : row.altText,
          },
        });
      } else {
        const db = getSqliteDb();
        const row = db.prepare("SELECT * FROM site_media_slots WHERE id = ?").get(payload.id);
        if (!row) {
          return NextResponse.json({ error: "Site media slot not found." }, { status: 404 });
        }
        slotKey = String(row.slot_key);
        const nextImg =
          payload.imageUrl !== undefined
            ? sanitizeImageUrl(payload.imageUrl)
            : row.image_url
              ? String(row.image_url)
              : null;
        const nextIcon =
          payload.iconName !== undefined
            ? payload.iconName
              ? sanitizeText(payload.iconName, 80)
              : null
            : row.icon_name
              ? String(row.icon_name)
              : null;
        const nextAlt =
          payload.altText !== undefined
            ? sanitizeText(payload.altText, 260)
            : String(row.alt_text || "");

        db.prepare(
          "UPDATE site_media_slots SET image_url = ?, icon_name = ?, alt_text = ?, updated_at = ? WHERE id = ?"
        ).run(nextImg, nextIcon, nextAlt, now, payload.id);
      }

      await logAudit({
        actorId: session.userId,
        actorEmail: session.email,
        action: "ADMIN_SITE_SLOT_UPDATED",
        targetType: "site_media_slot",
        targetId: slotKey,
      });
      return NextResponse.json({ ok: true });
    }

    case "restore_site_slot_default": {
      if (isPostgresEnabled()) {
        const prisma = await getPrisma();
        const row = await prisma.siteMediaSlot.findUnique({
          where: { id: payload.id },
          select: { slotKey: true },
        });
        if (!row) {
          return NextResponse.json({ error: "Site media slot not found." }, { status: 404 });
        }
        const def = getDefaultSlotFallback(row.slotKey);
        if (!def) {
          return NextResponse.json({ error: "Default slot definition not found." }, { status: 404 });
        }
        await prisma.siteMediaSlot.update({
          where: { id: payload.id },
          data: { imageUrl: def.imageUrl, iconName: def.iconName, altText: def.altText },
        });
        await logAudit({
          actorId: session.userId,
          actorEmail: session.email,
          action: "ADMIN_SITE_SLOT_RESTORED",
          targetType: "site_media_slot",
          targetId: def.slotKey,
        });
      } else {
        const db = getSqliteDb();
        const row = db.prepare("SELECT slot_key FROM site_media_slots WHERE id = ?").get(payload.id);
        if (!row) {
          return NextResponse.json({ error: "Site media slot not found." }, { status: 404 });
        }
        const def = getDefaultSlotFallback(String(row.slot_key));
        if (!def) {
          return NextResponse.json({ error: "Default slot definition not found." }, { status: 404 });
        }
        db.prepare(
          "UPDATE site_media_slots SET image_url = ?, icon_name = ?, alt_text = ?, updated_at = ? WHERE id = ?"
        ).run(def.imageUrl, def.iconName, def.altText, now, payload.id);
        await logAudit({
          actorId: session.userId,
          actorEmail: session.email,
          action: "ADMIN_SITE_SLOT_RESTORED",
          targetType: "site_media_slot",
          targetId: def.slotKey,
        });
      }
      return NextResponse.json({ ok: true });
    }

    case "swap_site_slots": {
      if (isPostgresEnabled()) {
        const prisma = await getPrisma();
        const [src, tgt] = await Promise.all([
          prisma.siteMediaSlot.findUnique({ where: { id: payload.sourceId } }),
          prisma.siteMediaSlot.findUnique({ where: { id: payload.targetId } }),
        ]);
        if (!src || !tgt) {
          return NextResponse.json({ error: "Site media slot not found." }, { status: 404 });
        }
        await prisma.$transaction([
          prisma.siteMediaSlot.update({
            where: { id: payload.sourceId },
            data: { imageUrl: tgt.imageUrl, iconName: tgt.iconName, altText: tgt.altText },
          }),
          prisma.siteMediaSlot.update({
            where: { id: payload.targetId },
            data: { imageUrl: src.imageUrl, iconName: src.iconName, altText: src.altText },
          }),
        ]);
      } else {
        const db = getSqliteDb();
        const src = db.prepare("SELECT * FROM site_media_slots WHERE id = ?").get(payload.sourceId);
        const tgt = db.prepare("SELECT * FROM site_media_slots WHERE id = ?").get(payload.targetId);
        if (!src || !tgt) {
          return NextResponse.json({ error: "Site media slot not found." }, { status: 404 });
        }
        const upd = db.prepare(
          "UPDATE site_media_slots SET image_url = ?, icon_name = ?, alt_text = ?, updated_at = ? WHERE id = ?"
        );
        upd.run(tgt.image_url, tgt.icon_name, tgt.alt_text, now, payload.sourceId);
        upd.run(src.image_url, src.icon_name, src.alt_text, now, payload.targetId);
      }

      await logAudit({
        actorId: session.userId,
        actorEmail: session.email,
        action: "ADMIN_SITE_SLOTS_SWAPPED",
        targetType: "site_media_slot",
        targetId: `${payload.sourceId}<->${payload.targetId}`,
      });
      return NextResponse.json({ ok: true });
    }
  }
}

export async function POST(req: Request) {
  return handleMutation(req);
}

export async function PATCH(req: Request) {
  return handleMutation(req);
}
