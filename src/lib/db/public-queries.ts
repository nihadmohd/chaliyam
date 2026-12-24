import { getPrisma, isPostgresEnabled } from "./prisma";
import { getSqliteDb, safeJsonParse } from "./sqlite-engine";
import {
  getGlobalSettings,
  mapDirectoryRow,
  mapPlanRow,
  mapUserRow,
  toIso,
} from "./helpers";
import { getCategoryConfigs, getCategoryConfigMap, getSiteMediaSlotMap } from "./media-helpers";
import { getActiveFeaturedAds } from "./ads-helpers";

export async function getApprovedDirectoryListings() {
  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const rows = await prisma.directoryListing.findMany({
      where: { status: "approved" },
      orderBy: [{ isFeatured: "desc" }, { name: "asc" }],
    });
    return rows.map(mapDirectoryRow);
  }
  const db = getSqliteDb();
  return db
    .prepare("SELECT * FROM directory_listings WHERE status = 'approved' ORDER BY is_featured DESC, name ASC")
    .all()
    .map(mapDirectoryRow);
}

export async function getApprovedDirectoryBySlug(slug: string) {
  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const row = await prisma.directoryListing.findFirst({
      where: { slug, status: "approved" },
    });
    return row ? mapDirectoryRow(row) : null;
  }
  const db = getSqliteDb();
  const row = db
    .prepare("SELECT * FROM directory_listings WHERE slug = ? AND status = 'approved'")
    .get(slug);
  return row ? mapDirectoryRow(row) : null;
}

export async function getRelatedDirectoryListings(
  category: string,
  excludeSlug: string,
  limit = 3
) {
  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const rows = await prisma.directoryListing.findMany({
      where: { category, slug: { not: excludeSlug }, status: "approved" },
      take: limit,
    });
    return rows.map(mapDirectoryRow);
  }
  const db = getSqliteDb();
  return db
    .prepare("SELECT * FROM directory_listings WHERE category = ? AND slug != ? AND status = 'approved' LIMIT ?")
    .all(category, excludeSlug, limit)
    .map(mapDirectoryRow);
}

export async function getApprovedMarketplaceItems() {
  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const rows = await prisma.marketplaceItem.findMany({
      where: { status: "approved" },
      orderBy: { createdAt: "desc" },
    });
    return rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      sellerName: r.sellerName,
      title: r.title,
      description: r.description,
      category: r.category,
      priceInr: r.priceInr,
      isNegotiable: r.isNegotiable,
      condition: r.condition,
      location: r.location,
      contactPhone: r.contactPhone,
      contactWhatsapp: r.contactWhatsapp,
      images: safeJsonParse<string[]>(r.images, []),
      status: r.status,
      createdAt: r.createdAt.toISOString(),
    }));
  }
  const db = getSqliteDb();
  return db
    .prepare("SELECT * FROM marketplace_items WHERE status = 'approved' ORDER BY created_at DESC")
    .all()
    .map((r) => ({
      id: String(r.id),
      slug: String(r.slug),
      sellerName: String(r.seller_name),
      title: String(r.title),
      description: String(r.description),
      category: String(r.category),
      priceInr: Number(r.price_inr),
      isNegotiable: Boolean(r.is_negotiable),
      condition: String(r.condition),
      location: String(r.location),
      contactPhone: String(r.contact_phone),
      contactWhatsapp: r.contact_whatsapp ? String(r.contact_whatsapp) : null,
      images: safeJsonParse<string[]>(r.images, []),
      status: String(r.status),
      createdAt: String(r.created_at),
    }));
}

export async function getApprovedJobs() {
  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const rows = await prisma.jobListing.findMany({
      where: { status: "approved" },
      orderBy: { createdAt: "desc" },
    });
    return rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      companyName: r.companyName,
      title: r.title,
      description: r.description,
      workMode: r.workMode,
      location: r.location,
      salaryText: r.salaryText,
      requirements: r.requirements,
      contactEmail: r.contactEmail,
      contactPhone: r.contactPhone,
      createdAt: r.createdAt.toISOString(),
    }));
  }
  const db = getSqliteDb();
  return db
    .prepare("SELECT * FROM job_listings WHERE status = 'approved' ORDER BY created_at DESC")
    .all()
    .map((r) => ({
      id: String(r.id),
      slug: String(r.slug),
      companyName: String(r.company_name),
      title: String(r.title),
      description: String(r.description),
      workMode: String(r.work_mode),
      location: String(r.location),
      salaryText: String(r.salary_text),
      requirements: r.requirements ? String(r.requirements) : null,
      contactEmail: r.contact_email ? String(r.contact_email) : null,
      contactPhone: String(r.contact_phone),
      createdAt: String(r.created_at),
    }));
}

export async function getApprovedRentals() {
  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const rows = await prisma.rentalListing.findMany({
      where: { status: "approved" },
      orderBy: { createdAt: "desc" },
    });
    return rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      ownerName: r.ownerName,
      title: r.title,
      category: r.category,
      bookingMode: r.bookingMode,
      description: r.description,
      dailyRateText: r.dailyRateText,
      transmission: r.transmission,
      fuelType: r.fuelType,
      seats: r.seats,
      location: r.location,
      contactPhone: r.contactPhone,
      contactWhatsapp: r.contactWhatsapp,
      images: safeJsonParse<string[]>(r.images, []),
      isAvailable: r.isAvailable,
    }));
  }
  const db = getSqliteDb();
  return db
    .prepare("SELECT * FROM rental_listings WHERE status = 'approved' ORDER BY created_at DESC")
    .all()
    .map((r) => ({
      id: String(r.id),
      slug: String(r.slug),
      ownerName: String(r.owner_name),
      title: String(r.title),
      category: String(r.category),
      bookingMode: String(r.booking_mode),
      description: String(r.description),
      dailyRateText: String(r.daily_rate_text),
      transmission: r.transmission ? String(r.transmission) : null,
      fuelType: r.fuel_type ? String(r.fuel_type) : null,
      seats: r.seats !== null ? Number(r.seats) : null,
      location: String(r.location),
      contactPhone: String(r.contact_phone),
      contactWhatsapp: r.contact_whatsapp ? String(r.contact_whatsapp) : null,
      images: safeJsonParse<string[]>(r.images, []),
      isAvailable: Boolean(r.is_available),
    }));
}

export async function getApprovedTransportSchedules() {
  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const rows = await prisma.transportSchedule.findMany({
      where: { status: "approved" },
      orderBy: [{ serviceType: "asc" }, { routeName: "asc" }],
    });
    return rows.map((r) => ({
      id: r.id,
      routeName: r.routeName,
      serviceType: r.serviceType,
      origin: r.origin,
      destination: r.destination,
      viaStops: r.viaStops,
      departures: safeJsonParse<string[]>(r.departures, []),
      frequencyNote: r.frequencyNote,
      contactInfo: r.contactInfo,
      updatedAt: r.updatedAt.toISOString(),
    }));
  }
  const db = getSqliteDb();
  return db
    .prepare("SELECT * FROM transport_schedules WHERE status = 'approved' ORDER BY service_type ASC, route_name ASC")
    .all()
    .map((r) => ({
      id: String(r.id),
      routeName: String(r.route_name),
      serviceType: String(r.service_type),
      origin: String(r.origin),
      destination: String(r.destination),
      viaStops: r.via_stops ? String(r.via_stops) : null,
      departures: safeJsonParse<string[]>(r.departures, []),
      frequencyNote: r.frequency_note ? String(r.frequency_note) : null,
      contactInfo: r.contact_info ? String(r.contact_info) : null,
      updatedAt: toIso(r.updated_at),
    }));
}

export async function getApprovedTourismSpots() {
  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const rows = await prisma.tourismSpot.findMany({
      where: { status: "approved" },
      orderBy: { createdAt: "desc" },
    });
    return rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      spotType: r.spotType,
      summary: r.summary,
      description: r.description,
      highlights: safeJsonParse<string[]>(r.highlights, []),
      bestTime: r.bestTime,
      mapsUrl: r.mapsUrl,
      address: r.address,
      imageUrl: r.imageUrl || "",
      galleryImages: safeJsonParse<string[]>(r.galleryImages, []),
    }));
  }
  const db = getSqliteDb();
  return db
    .prepare("SELECT * FROM tourism_spots WHERE status = 'approved' ORDER BY created_at DESC")
    .all()
    .map((r) => ({
      id: String(r.id),
      slug: String(r.slug),
      name: String(r.name),
      spotType: String(r.spot_type),
      summary: String(r.summary),
      description: String(r.description),
      highlights: safeJsonParse<string[]>(r.highlights, []),
      bestTime: r.best_time ? String(r.best_time) : null,
      mapsUrl: String(r.maps_url),
      address: String(r.address),
      imageUrl: r.image_url ? String(r.image_url) : "",
      galleryImages: safeJsonParse<string[]>(r.gallery_images, []),
    }));
}

export async function getApprovedCommunities() {
  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const rows = await prisma.community.findMany({
      where: { status: "approved" },
      orderBy: { name: "asc" },
    });
    return rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      category: r.category,
      description: r.description,
      wardOrArea: r.wardOrArea,
      meetingSchedule: r.meetingSchedule,
      contactPhone: r.contactPhone,
      members: safeJsonParse<Array<{ name: string; role: string; phone?: string }>>(r.members, []),
      events: safeJsonParse<Array<{ title: string; date: string; location?: string }>>(r.events, []),
      imageUrl: r.imageUrl || "",
      galleryImages: safeJsonParse<string[]>(r.galleryImages, []),
      photoFallbackRef: r.photoFallbackRef || `COMM-${r.id}`,
    }));
  }
  const db = getSqliteDb();
  return db
    .prepare("SELECT * FROM communities WHERE status = 'approved' ORDER BY name ASC")
    .all()
    .map((r) => ({
      id: String(r.id),
      slug: String(r.slug),
      name: String(r.name),
      category: String(r.category),
      description: String(r.description),
      wardOrArea: String(r.ward_or_area),
      meetingSchedule: r.meeting_schedule ? String(r.meeting_schedule) : null,
      contactPhone: r.contact_phone ? String(r.contact_phone) : null,
      members: safeJsonParse<Array<{ name: string; role: string; phone?: string }>>(r.members, []),
      events: safeJsonParse<Array<{ title: string; date: string; location?: string }>>(r.events, []),
      imageUrl: r.image_url ? String(r.image_url) : "",
      galleryImages: safeJsonParse<string[]>(r.gallery_images, []),
      photoFallbackRef: r.photo_fallback_ref ? String(r.photo_fallback_ref) : `COMM-${r.id}`,
    }));
}

export async function getApprovedPeopleData() {
  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const [rawUsers, rawFreelance] = await Promise.all([
      prisma.user.findMany({
        where: { status: "approved" },
        orderBy: [{ isProminent: "desc" }, { fullName: "asc" }],
      }),
      prisma.freelanceService.findMany({
        where: { status: "approved" },
        include: { user: { select: { fullName: true, ward: true } } },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const users = rawUsers.map(mapUserRow);
    const freelance = rawFreelance.map((f) => ({
      id: f.id,
      userId: f.userId,
      userName: f.user?.fullName || "Chaliyam Member",
      userWard: f.user?.ward || "Chaliyam",
      title: f.title,
      category: f.category,
      description: f.description,
      rateText: f.rateText,
      contactPhone: f.contactPhone,
      imageUrl: f.imageUrl,
    }));

    return {
      prominent: users.filter((u) => u.isProminent),
      members: users.filter((u) => !u.isProminent),
      freelance,
    };
  }

  const db = getSqliteDb();
  const users = db
    .prepare("SELECT * FROM users WHERE status = 'approved' ORDER BY is_prominent DESC, full_name ASC")
    .all()
    .map(mapUserRow);

  const freelance = db
    .prepare(`
      SELECT f.*, u.full_name as user_name, u.ward as user_ward
      FROM freelance_services f
      LEFT JOIN users u ON u.id = f.user_id
      WHERE f.status = 'approved'
      ORDER BY f.created_at DESC
    `)
    .all()
    .map((f) => ({
      id: String(f.id),
      userId: String(f.user_id),
      userName: String(f.user_name || "Chaliyam Member"),
      userWard: String(f.user_ward || "Chaliyam"),
      title: String(f.title),
      category: String(f.category),
      description: String(f.description),
      rateText: String(f.rate_text),
      contactPhone: String(f.contact_phone),
      imageUrl: f.image_url ? String(f.image_url) : null,
    }));

  return {
    prominent: users.filter((u) => u.isProminent),
    members: users.filter((u) => !u.isProminent),
    freelance,
  };
}

export async function getHomepageData() {
  const [settings, siteSlots, hubCategories, dirCategories, tourismCategories, featuredAds] =
    await Promise.all([
      getGlobalSettings(),
      getSiteMediaSlotMap(),
      getCategoryConfigMap("hub"),
      getCategoryConfigMap("directory"),
      getCategoryConfigMap("tourism"),
      getActiveFeaturedAds("homepage"),
    ]);

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const [
      featuredListingsRaw,
      totalDirectory,
      transportRaw,
      tourismRaw,
      prominentRaw,
      plansRaw,
      marketplace,
      jobs,
      rentals,
      communities,
      posSkus,
    ] = await Promise.all([
      prisma.directoryListing.findMany({
        where: { status: "approved", isFeatured: true },
        orderBy: { name: "asc" },
        take: 9,
      }),
      prisma.directoryListing.count({ where: { status: "approved" } }),
      prisma.transportSchedule.findMany({ where: { status: "approved" }, take: 4 }),
      prisma.tourismSpot.findMany({ where: { status: "approved" }, take: 4 }),
      prisma.user.findMany({ where: { status: "approved", isProminent: true }, take: 5 }),
      prisma.subscriptionPlan.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
      prisma.marketplaceItem.count({ where: { status: "approved" } }),
      prisma.jobListing.count({ where: { status: "approved" } }),
      prisma.rentalListing.count({ where: { status: "approved" } }),
      prisma.community.count({ where: { status: "approved" } }),
      prisma.posProduct.count(),
    ]);

    return {
      settings,
      siteSlots,
      hubCategories,
      dirCategories,
      tourismCategories,
      featuredAds,
      featuredListings: featuredListingsRaw.map(mapDirectoryRow),
      transportPreview: transportRaw.map((r) => ({
        id: r.id,
        routeName: r.routeName,
        serviceType: r.serviceType,
        origin: r.origin,
        destination: r.destination,
        departures: safeJsonParse<string[]>(r.departures, []),
      })),
      tourismPreview: tourismRaw.map((r) => ({
        id: r.id,
        slug: r.slug,
        name: r.name,
        spotType: r.spotType,
        summary: r.summary,
        imageUrl: r.imageUrl || "",
      })),
      prominentPeople: prominentRaw.map(mapUserRow),
      plans: plansRaw.map(mapPlanRow),
      counts: {
        directory: totalDirectory,
        marketplace,
        jobs,
        rentals,
        communities,
        posSkus,
      },
    };
  }

  const db = getSqliteDb();
  const featuredListings = db
    .prepare("SELECT * FROM directory_listings WHERE status = 'approved' AND is_featured = 1 ORDER BY name ASC LIMIT 9")
    .all()
    .map(mapDirectoryRow);
  const totalDirectory = Number(
    db.prepare("SELECT COUNT(*) as c FROM directory_listings WHERE status = 'approved'").get()?.c ?? 0
  );
  const transportPreview = db
    .prepare("SELECT * FROM transport_schedules WHERE status = 'approved' LIMIT 4")
    .all()
    .map((r) => ({
      id: String(r.id),
      routeName: String(r.route_name),
      serviceType: String(r.service_type),
      origin: String(r.origin),
      destination: String(r.destination),
      departures: safeJsonParse<string[]>(r.departures, []),
    }));
  const tourismPreview = db
    .prepare("SELECT * FROM tourism_spots WHERE status = 'approved' LIMIT 4")
    .all()
    .map((r) => ({
      id: String(r.id),
      slug: String(r.slug),
      name: String(r.name),
      spotType: String(r.spot_type),
      summary: String(r.summary),
      imageUrl: r.image_url ? String(r.image_url) : "",
    }));
  const prominentPeople = db
    .prepare("SELECT * FROM users WHERE status = 'approved' AND is_prominent = 1 LIMIT 5")
    .all()
    .map(mapUserRow);
  const plans = db
    .prepare("SELECT * FROM subscription_plans WHERE is_active = 1 ORDER BY sort_order ASC")
    .all()
    .map(mapPlanRow);

  return {
    settings,
    siteSlots,
    hubCategories,
    dirCategories,
    tourismCategories,
    featuredAds,
    featuredListings,
    transportPreview,
    tourismPreview,
    prominentPeople,
    plans,
    counts: {
      directory: totalDirectory,
      marketplace: Number(db.prepare("SELECT COUNT(*) as c FROM marketplace_items WHERE status = 'approved'").get()?.c ?? 0),
      jobs: Number(db.prepare("SELECT COUNT(*) as c FROM job_listings WHERE status = 'approved'").get()?.c ?? 0),
      rentals: Number(db.prepare("SELECT COUNT(*) as c FROM rental_listings WHERE status = 'approved'").get()?.c ?? 0),
      communities: Number(db.prepare("SELECT COUNT(*) as c FROM communities WHERE status = 'approved'").get()?.c ?? 0),
      posSkus: Number(db.prepare("SELECT COUNT(*) as c FROM pos_products").get()?.c ?? 0),
    },
  };
}

export async function getPublicSettingsPayload() {
  const [settings, siteSlots, categoryConfigs] = await Promise.all([
    getGlobalSettings(),
    getSiteMediaSlotMap(),
    getCategoryConfigs(),
  ]);

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const [
      plansRaw,
      directory,
      marketplace,
      jobs,
      rentals,
      transport,
      tourism,
      communities,
      prominentPeople,
      tenants,
    ] = await Promise.all([
      prisma.subscriptionPlan.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
      prisma.directoryListing.count({ where: { status: "approved" } }),
      prisma.marketplaceItem.count({ where: { status: "approved" } }),
      prisma.jobListing.count({ where: { status: "approved" } }),
      prisma.rentalListing.count({ where: { status: "approved" } }),
      prisma.transportSchedule.count({ where: { status: "approved" } }),
      prisma.tourismSpot.count({ where: { status: "approved" } }),
      prisma.community.count({ where: { status: "approved" } }),
      prisma.user.count({ where: { isProminent: true, status: "approved" } }),
      prisma.tenant.count({ where: { isActive: true } }),
    ]);

    return {
      settings,
      siteSlots,
      categoryConfigs,
      plans: plansRaw.map(mapPlanRow),
      stats: {
        directory,
        marketplace,
        jobs,
        rentals,
        transport,
        tourism,
        communities,
        prominentPeople,
        tenants,
      },
    };
  }

  const db = getSqliteDb();
  const plans = db
    .prepare("SELECT * FROM subscription_plans WHERE is_active = 1 ORDER BY sort_order ASC")
    .all()
    .map(mapPlanRow);
  const count = (table: string, where = "status = 'approved'") =>
    Number(db.prepare(`SELECT COUNT(*) as c FROM ${table} WHERE ${where}`).get()?.c ?? 0);

  return {
    settings,
    siteSlots,
    categoryConfigs,
    plans,
    stats: {
      directory: count("directory_listings"),
      marketplace: count("marketplace_items"),
      jobs: count("job_listings"),
      rentals: count("rental_listings"),
      transport: count("transport_schedules"),
      tourism: count("tourism_spots"),
      communities: count("communities"),
      prominentPeople: count("users", "is_prominent = 1 AND status = 'approved'"),
      tenants: Number(db.prepare("SELECT COUNT(*) as c FROM tenants WHERE is_active = 1").get()?.c ?? 0),
    },
  };
}
