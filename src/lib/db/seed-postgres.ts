import type { PrismaClient } from "@prisma/client";
import {
  getDirectorySeedWithMaps,
  SEED_COMMUNITIES,
  SEED_FREELANCE,
  SEED_JOBS,
  SEED_MARKETPLACE,
  SEED_POS_BATCHES,
  SEED_POS_CUSTOMERS,
  SEED_POS_OFFERS,
  SEED_POS_PRODUCTS,
  SEED_POS_SUPPLIERS,
  SEED_PROMINENT_PEOPLE,
  SEED_RENTALS,
  SEED_SUBSCRIPTION_PLANS,
  SEED_TENANTS,
  SEED_TOURISM,
  SEED_TRANSPORT,
} from "@/data/chaliyam-seed";
import { PHOTO_FALLBACK_EMAIL, SITE_URL } from "@/lib/constants";
import {
  BUILTIN_IMAGES,
  DEFAULT_CATEGORY_CONFIGS,
  DEFAULT_SITE_MEDIA_SLOTS,
} from "@/lib/media-defaults";
import { hashPassword } from "@/lib/security";

/**
 * Idempotently seeds media configs, built-in images, and ChaliyamMark brand slot.
 * Concurrency-safe across simultaneous serverless cold starts via ON CONFLICT DO NOTHING.
 */
export async function ensurePostgresMediaSeeds(prisma: PrismaClient): Promise<void> {
  const hasRedesignedLogo = await prisma.mediaAsset.findUnique({
    where: { id: "media_builtin_logo" },
    select: { id: true },
  });

  await Promise.all([
    DEFAULT_CATEGORY_CONFIGS.length > 0
      ? prisma.categoryConfig.createMany({
          data: DEFAULT_CATEGORY_CONFIGS.map((c) => ({
            id: c.id,
            scope: c.scope,
            key: c.key,
            label: c.label,
            iconName: c.iconName,
            iconImageUrl: c.iconImageUrl,
            defaultImageUrl: c.defaultImageUrl,
            sortOrder: c.sortOrder,
          })),
          skipDuplicates: true,
        })
      : Promise.resolve(),
    DEFAULT_SITE_MEDIA_SLOTS.length > 0
      ? prisma.siteMediaSlot.createMany({
          data: DEFAULT_SITE_MEDIA_SLOTS.map((s) => ({
            id: s.id,
            slotKey: s.slotKey,
            label: s.label,
            pageName: s.pageName,
            description: s.description,
            imageUrl: s.imageUrl,
            iconName: s.iconName,
            altText: s.altText,
          })),
          skipDuplicates: true,
        })
      : Promise.resolve(),
    prisma.mediaAsset.createMany({
      data: BUILTIN_IMAGES.map((img) => ({
        id: img.id,
        filename: img.filename,
        originalName: img.originalName,
        url: img.url,
        mimeType: img.mimeType,
        sizeBytes: 0,
        source: img.source,
        createdById: "user_super_admin",
      })),
      skipDuplicates: true,
    }),
  ]);

  if (!hasRedesignedLogo) {
    await prisma.siteMediaSlot.updateMany({
      where: {
        id: "slot_brand_logo",
        iconName: "Anchor",
        imageUrl: null,
      },
      data: {
        iconName: "ChaliyamMark",
        description:
          "Bespoke Chaliyam estuary emblem in the header and footer. Keep default mark, pick any icon, or upload a custom logo.",
      },
    });
  }
}

/**
 * Full idempotent PostgreSQL bootstrap & seed.
 * Uses dependency-tiered parallel createMany({ skipDuplicates: true }) so concurrent
 * serverless cold starts finish rapidly without P2002 unique-constraint races.
 */
export async function seedPostgresDatabase(
  prisma: PrismaClient,
  options: { skipIfSeeded?: boolean } = {}
): Promise<void> {
  if (options.skipIfSeeded) {
    const existingSettings = await prisma.globalSetting.findUnique({
      where: { id: "singleton" },
      select: { id: true },
    });
    if (existingSettings) {
      await ensurePostgresMediaSeeds(prisma);
      return;
    }
  }

  const now = new Date();
  const futureDays = (d: number) => new Date(now.getTime() + d * 86_400_000);
  const pastDays = (d: number) => new Date(now.getTime() - d * 86_400_000);

  const adminEmail = (process.env.SEED_ADMIN_EMAIL || PHOTO_FALLBACK_EMAIL)
    .trim()
    .replace(/^["']|["']$/g, "")
    .toLowerCase();
  const adminPassword = (process.env.SEED_ADMIN_PASSWORD || "ChangeMe@Chaliyam2026")
    .trim()
    .replace(/^["']|["']$/g, "");

  // Precompute password hashes cleanly outside DB roundtrips (only 3 distinct hashes!)
  const superAdminHash = hashPassword(adminPassword);
  const posStaffHash = hashPassword("Chaliyam@POS2026");
  const demoUserHash = hashPassword("Chaliyam@Demo2026");

  // Tier 1: Global settings, plans, tenants (zero upstream FK dependencies)
  await Promise.all([
    prisma.globalSetting.createMany({
      data: [
        {
          id: "singleton",
          platformName: "Chaliyam",
          platformTagline: "Hyper-Local Digital Ecosystem",
          freePlatformOverride: false,
          announcementEnabled: true,
          announcementText:
            "Welcome to Chaliyam Digital Hub — 7-day free trial active for all new businesses & offline-first POS billing accounts.",
          announcementTone: "info",
          photoFallbackEmail: PHOTO_FALLBACK_EMAIL,
          autoDeleteUnapprovedDays: 14,
          defaultTrialDays: 7,
          platformFeePercent: 0,
          seoTitle: "Chaliyam — Hyper-Local Directory, Offline POS, Marketplace, Jobs & Tourism",
          seoDescription:
            "Discover 76+ Chaliyam shops, pharmacies, schools, KSRTC & Jankar boat timings, rentals, jobs, marketplace listings, communities, and offline-first POS billing in Kozhikode, Kerala.",
          napAddress: "Chaliyam Harbour Road, Near Yaaram Bus Stop, Kozhikode, Kerala 673301, India",
          napPhone: "+91 495 247 0100",
          napEmail: PHOTO_FALLBACK_EMAIL,
          adInquiryEmail: PHOTO_FALLBACK_EMAIL,
          adRateCardText: "Sponsored Shop Banner & Featured Placement — Email Admin for rates & slots",
          showEmptyAdSlots: true,
        },
      ],
      skipDuplicates: true,
    }),
    prisma.subscriptionPlan.createMany({
      data: SEED_SUBSCRIPTION_PLANS.map((p) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        description: p.description,
        priceInr: p.priceInr,
        billingCycle: p.billingCycle,
        features: p.features,
        isActive: p.isActive,
        isDefaultTrial: p.isDefaultTrial,
        trialDays: p.trialDays,
        sortOrder: p.sortOrder,
      })),
      skipDuplicates: true,
    }),
    prisma.tenant.createMany({
      data: SEED_TENANTS.map((t) => ({
        id: t.id,
        slug: t.slug,
        name: t.name,
        gstin: t.gstin,
        phone: t.phone,
        address: t.address,
        isActive: true,
      })),
      skipDuplicates: true,
    }),
  ]);

  // Tier 2: Users, standalone listings, suppliers & media defaults
  const userRows = [
    {
      id: "user_super_admin",
      email: adminEmail,
      passwordHash: superAdminHash,
      fullName: "Chaliyam Super Admin",
      phone: "+91 495 247 0100",
      ward: "Chaliyam Central",
      bio: "Platform owner and Super Administrator governing Chaliyam's directory, POS tenants, moderation, and backups.",
      role: "SUPER_ADMIN",
      status: "approved",
      businessRequestStatus: "none",
      businessRequestNote: null,
      isProminent: false,
      prominentTitle: null,
      prominentCategory: null,
      tenantId: "tenant_beevis",
      subscriptionPlanId: "plan_enterprise",
      trialEndsAt: null,
      autoDeleteAt: null,
      approvedAt: now,
      approvedById: "user_super_admin",
    },
    ...SEED_PROMINENT_PEOPLE.map((u) => {
      const isPos = u.role === "MANAGER" || u.role === "CASHIER";
      return {
        id: u.id,
        email: u.email.toLowerCase(),
        passwordHash: isPos ? posStaffHash : demoUserHash,
        fullName: u.fullName,
        phone: u.phone,
        ward: u.ward,
        bio: u.bio,
        role: u.role,
        status: u.status,
        businessRequestStatus:
          ("businessRequestStatus" in u && u.businessRequestStatus) || "none",
        businessRequestNote:
          ("businessRequestNote" in u && u.businessRequestNote) || null,
        isProminent: u.isProminent,
        prominentTitle: u.prominentTitle,
        prominentCategory: u.prominentCategory,
        tenantId: ("tenantId" in u && u.tenantId) || null,
        subscriptionPlanId: "plan_trial_7day",
        trialEndsAt: futureDays(7),
        autoDeleteAt: u.status === "pending_review" ? futureDays(14) : null,
        approvedAt: u.status === "approved" ? now : null,
        approvedById: u.status === "approved" ? "user_super_admin" : null,
      };
    }),
  ];

  await Promise.all([
    prisma.user.createMany({ data: userRows, skipDuplicates: true }),
    prisma.marketplaceItem.createMany({
      data: SEED_MARKETPLACE.map((m) => ({
        ...m,
        autoDeleteAt: m.status === "pending_review" ? futureDays(14) : null,
      })),
      skipDuplicates: true,
    }),
    prisma.jobListing.createMany({ data: SEED_JOBS, skipDuplicates: true }),
    prisma.rentalListing.createMany({ data: SEED_RENTALS, skipDuplicates: true }),
    prisma.transportSchedule.createMany({ data: SEED_TRANSPORT, skipDuplicates: true }),
    prisma.tourismSpot.createMany({
      data: SEED_TOURISM.map((ts) => ({
        ...ts,
        galleryImages: ts.imageUrl ? [ts.imageUrl] : [],
      })),
      skipDuplicates: true,
    }),
    prisma.community.createMany({
      data: SEED_COMMUNITIES.map((c) => ({
        ...c,
        galleryImages: c.imageUrl ? [c.imageUrl] : [],
        photoFallbackRef: `COMM-${c.id}`,
      })),
      skipDuplicates: true,
    }),
    prisma.posSupplier.createMany({ data: SEED_POS_SUPPLIERS, skipDuplicates: true }),
    ensurePostgresMediaSeeds(prisma),
  ]);

  // Tier 3: Directory (links to tenants & user_beevis_mgr), Freelance (links to users), POS Products (links to tenants)
  const tenantBySlug = new Map(SEED_TENANTS.map((t) => [t.slug, t.id]));
  await Promise.all([
    prisma.directoryListing.createMany({
      data: getDirectorySeedWithMaps().map((d) => {
        const id = `dir_${String(d.num).padStart(3, "0")}`;
        return {
          id,
          slug: d.slug,
          tenantId: d.tenantSlug ? tenantBySlug.get(d.tenantSlug) || null : null,
          ownerId: d.tenantSlug === "beevis-supermarket" ? "user_beevis_mgr" : null,
          name: d.name,
          category: d.category,
          subCategory: d.subCategory,
          description: d.description,
          address: d.address,
          landmark: d.landmark,
          googleMapsUrl: d.googleMapsUrl,
          lat: d.lat,
          lng: d.lng,
          phone: d.phone,
          whatsapp: d.whatsapp,
          email: PHOTO_FALLBACK_EMAIL,
          website: `${SITE_URL}/directory/${d.slug}`,
          mainImage: d.mainImage,
          galleryImages: [d.mainImage],
          operatingHours: d.hours,
          services: d.services,
          products: d.products,
          isFeatured: d.isFeatured,
          isVerified: true,
          status: "approved",
          photoFallbackRef: `DIR-${id}`,
        };
      }),
      skipDuplicates: true,
    }),
    prisma.freelanceService.createMany({ data: SEED_FREELANCE, skipDuplicates: true }),
    prisma.posProduct.createMany({ data: SEED_POS_PRODUCTS, skipDuplicates: true }),
  ]);

  // Tier 4: POS Batches, Purchases, Ledger, Customers, Offers, Sales & Audit Log
  const sampleSales = [
    {
      idx: 1,
      daysAgo: 5,
      counter: "COUNTER-1",
      phone: "9847011223",
      cname: "Ameen Rasheed",
      method: "upi",
      items: [
        { productId: "prod_1", name: "Matta Rice (Palakkadan)", hsnCode: "1006", qty: 5, unit: "kg", rate: 56, cost: 46, gstRate: 0 },
        { productId: "prod_2", name: "Pure Coconut Oil 1L", hsnCode: "1513", qty: 2, unit: "l", rate: 270, cost: 232, gstRate: 5 },
      ],
    },
    {
      idx: 2,
      daysAgo: 4,
      counter: "COUNTER-2",
      phone: "9847022334",
      cname: "Suhara Begum",
      method: "card",
      items: [
        { productId: "prod_4", name: "Malabar Gold Tea 500g", hsnCode: "0902", qty: 2, unit: "pcs", rate: 199, cost: 168, gstRate: 5 },
        { productId: "prod_10", name: "Liquid Detergent 1L", hsnCode: "3402", qty: 2, unit: "l", rate: 189, cost: 145, gstRate: 18 },
      ],
    },
    {
      idx: 3,
      daysAgo: 3,
      counter: "COUNTER-1",
      phone: "9847033445",
      cname: "Prakash Menon",
      method: "cash",
      items: [
        { productId: "prod_7", name: "Fresh Broiler Chicken", hsnCode: "0207", qty: 2.5, unit: "kg", rate: 172, cost: 140, gstRate: 0 },
        { productId: "prod_5", name: "Fresh Tomato (Loose)", hsnCode: "0702", qty: 1.5, unit: "kg", rate: 42, cost: 30, gstRate: 0 },
        { productId: "prod_11", name: "Butter Cookies Box", hsnCode: "1905", qty: 2, unit: "box", rate: 105, cost: 80, gstRate: 12 },
      ],
    },
    {
      idx: 4,
      daysAgo: 2,
      counter: "COUNTER-2",
      phone: "9847011223",
      cname: "Ameen Rasheed",
      method: "split",
      items: [
        { productId: "prod_12", name: "Wayanad Black Pepper", hsnCode: "0904", qty: 0.5, unit: "kg", rate: 690, cost: 580, gstRate: 5 },
        { productId: "prod_14", name: "Choice Plum Cake 400g", hsnCode: "1905", qty: 2, unit: "pcs", rate: 215, cost: 165, gstRate: 18 },
      ],
    },
    {
      idx: 5,
      daysAgo: 1,
      counter: "COUNTER-1",
      phone: "9847022334",
      cname: "Suhara Begum",
      method: "upi",
      items: [
        { productId: "prod_1", name: "Matta Rice (Palakkadan)", hsnCode: "1006", qty: 10, unit: "kg", rate: 56, cost: 46, gstRate: 0 },
        { productId: "prod_9", name: "Herbal Bath Soap 125g", hsnCode: "3401", qty: 4, unit: "pcs", rate: 42, cost: 31, gstRate: 18 },
        { productId: "prod_13", name: "Chaliyam Honey Jar 250g", hsnCode: "0409", qty: 2, unit: "pcs", rate: 165, cost: 125, gstRate: 5 },
      ],
    },
    {
      idx: 6,
      daysAgo: 0,
      counter: "COUNTER-1",
      phone: "9847033445",
      cname: "Prakash Menon",
      method: "split",
      items: [
        { productId: "prod_2", name: "Pure Coconut Oil 1L", hsnCode: "1513", qty: 3, unit: "l", rate: 270, cost: 232, gstRate: 5 },
        { productId: "prod_6", name: "Small Onion (Sambar Ulli)", hsnCode: "0703", qty: 2, unit: "kg", rate: 76, cost: 58, gstRate: 0 },
        { productId: "prod_10", name: "Liquid Detergent 1L", hsnCode: "3402", qty: 1, unit: "l", rate: 189, cost: 145, gstRate: 18 },
      ],
    },
  ];

  await Promise.all([
    prisma.posBatch.createMany({
      data: SEED_POS_BATCHES.map((b) => ({
        id: b.id,
        tenantId: b.tenantId,
        productId: b.productId,
        batchNumber: b.batchNumber,
        expiryDate: futureDays(b.expiryOffsetDays),
        qty: b.qty,
        purchaseRate: b.purchaseRate,
        sellingRate: b.sellingRate,
      })),
      skipDuplicates: true,
    }),
    prisma.posPurchase.createMany({
      data: [
        {
          id: "pur_1",
          tenantId: "tenant_beevis",
          supplierId: "sup_1",
          invoiceNumber: "KZD/26-27/1042",
          invoiceDate: pastDays(4),
          taxableAmount: 24000,
          cgstAmount: 600,
          sgstAmount: 600,
          igstAmount: 0,
          totalAmount: 25200,
          paidAmount: 11000,
          items: [
            { name: "Matta Rice (Palakkadan)", qty: 200, rate: 46, gstRate: 0 },
            { name: "Pure Coconut Oil 1L", qty: 50, rate: 232, gstRate: 5 },
          ],
          status: "partial",
          createdAt: pastDays(4),
        },
        {
          id: "pur_2",
          tenantId: "tenant_beevis",
          supplierId: "sup_2",
          invoiceNumber: "MLD/26-27/0881",
          invoiceDate: pastDays(2),
          taxableAmount: 8000,
          cgstAmount: 425,
          sgstAmount: 425,
          igstAmount: 0,
          totalAmount: 8850,
          paidAmount: 4000,
          items: [
            { name: "Milma Fresh Milk 500ml", qty: 120, rate: 25, gstRate: 0 },
            { name: "Butter Cookies Box", qty: 40, rate: 80, gstRate: 12 },
          ],
          status: "partial",
          createdAt: pastDays(2),
        },
      ],
      skipDuplicates: true,
    }),
    prisma.posLedgerEntry.createMany({
      data: [
        {
          id: "led_1",
          tenantId: "tenant_beevis",
          supplierId: "sup_1",
          type: "purchase",
          amount: 25200,
          reference: "KZD/26-27/1042",
          note: "Rice & Coconut Oil ITC Invoice",
          createdAt: pastDays(4),
        },
        {
          id: "led_2",
          tenantId: "tenant_beevis",
          supplierId: "sup_1",
          type: "payment",
          amount: -11000,
          reference: "UPI-990122",
          note: "Part NEFT/UPI settlement",
          createdAt: pastDays(3),
        },
        {
          id: "led_3",
          tenantId: "tenant_beevis",
          supplierId: "sup_2",
          type: "purchase",
          amount: 8850,
          reference: "MLD/26-27/0881",
          note: "Dairy & Bakery restock",
          createdAt: pastDays(2),
        },
        {
          id: "led_4",
          tenantId: "tenant_beevis",
          supplierId: "sup_2",
          type: "payment",
          amount: -4000,
          reference: "CHQ-44110",
          note: "Partial payment",
          createdAt: pastDays(1),
        },
      ],
      skipDuplicates: true,
    }),
    prisma.posCustomer.createMany({
      data: SEED_POS_CUSTOMERS.map((c) => ({
        ...c,
        lastVisitAt: pastDays(1),
      })),
      skipDuplicates: true,
    }),
    prisma.posOffer.createMany({
      data: SEED_POS_OFFERS.map((o) => ({
        ...o,
        startsAt: pastDays(5),
        endsAt: futureDays(45),
      })),
      skipDuplicates: true,
    }),
    prisma.posSale.createMany({
      data: sampleSales.map((s) => {
        let subtotal = 0;
        let cgst = 0;
        let sgst = 0;
        const enriched = s.items.map((it) => {
          const lineTotal = Number((it.qty * it.rate).toFixed(2));
          const base = lineTotal / (1 + it.gstRate / 100);
          const gst = lineTotal - base;
          subtotal += lineTotal;
          cgst += gst / 2;
          sgst += gst / 2;
          return { ...it, lineTotal, gstAmount: Number(gst.toFixed(2)) };
        });
        const grand = Math.round(subtotal);
        const roundOff = Number((grand - subtotal).toFixed(2));
        const taxable = Number((subtotal - cgst - sgst).toFixed(2));
        const payments =
          s.method === "split"
            ? [
                { method: "cash", amount: Math.floor(grand / 2) },
                { method: "upi", amount: grand - Math.floor(grand / 2), reference: `UPI-CHL-${100 + s.idx}` },
              ]
            : [
                {
                  method: s.method,
                  amount: grand,
                  reference: s.method === "upi" ? `UPI-CHL-${200 + s.idx}` : undefined,
                },
              ];

        return {
          id: `sale_seed_${s.idx}`,
          tenantId: "tenant_beevis",
          clientSaleId: `client-seed-${s.idx}`,
          invoiceNumber: `CHL-BV-2627-${String(1000 + s.idx)}`,
          counterId: s.counter,
          cashierId: s.counter === "COUNTER-1" ? "user_cashier_1" : "user_beevis_mgr",
          customerPhone: s.phone,
          customerName: s.cname,
          items: enriched,
          subtotal: Number(subtotal.toFixed(2)),
          discountTotal: 0,
          taxableTotal: taxable,
          cgstTotal: Number(cgst.toFixed(2)),
          sgstTotal: Number(sgst.toFixed(2)),
          roundOff,
          grandTotal: grand,
          payments,
          loyaltyEarned: Math.floor(grand / 100),
          loyaltyRedeemed: 0,
          status: "completed",
          syncedFromOffline: s.idx === 4,
          createdAt: pastDays(s.daysAgo),
        };
      }),
      skipDuplicates: true,
    }),
    prisma.auditLog.createMany({
      data: [
        {
          id: "audit_seed_1",
          actorId: "user_super_admin",
          actorEmail: adminEmail,
          action: "PLATFORM_BOOTSTRAP",
          targetType: "system",
          targetId: "chaliyam",
          details: { directoryCount: 76, tenants: 3, posProducts: SEED_POS_PRODUCTS.length },
          ipAddress: "127.0.0.1",
        },
      ],
      skipDuplicates: true,
    }),
  ]);
}
