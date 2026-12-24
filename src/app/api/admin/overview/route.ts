import { NextResponse } from "next/server";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb, safeJsonParse } from "@/lib/db/sqlite-engine";
import { getGlobalSettings, mapDirectoryRow, mapPlanRow, mapUserRow, toIso } from "@/lib/db/helpers";
import { getSession, isAdminRole } from "@/lib/security";

export async function GET() {
  const session = await getSession();
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Super Admin or Admin privileges required." }, { status: 403 });
  }

  const settings = await getGlobalSettings();

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const nowDate = new Date();
    const [
      plansRaw,
      usersRaw,
      pendingDirRaw,
      pendingMktRaw,
      pendingJobsRaw,
      pendingRenRaw,
      pendingTrRaw,
      pendingTourRaw,
      pendingCommRaw,
      pendingFreeRaw,
      photoRequestsRaw,
      auditLogsRaw,
      dirCatRaw,
      posSalesRaw,
      expiredUsersCount,
      expiredDirCount,
      approvedDir,
      approvedMkt,
      approvedJobs,
      approvedRen,
      approvedTr,
      approvedTour,
      approvedComm,
      allDirBizRaw,
      activeShopAds,
      adRevenueAgg,
      pendingAdInquiries,
      tenantsRaw,
    ] = await Promise.all([
      prisma.subscriptionPlan.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.user.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.directoryListing.findMany({ where: { status: "pending_review" }, orderBy: { createdAt: "desc" } }),
      prisma.marketplaceItem.findMany({ where: { status: "pending_review" }, orderBy: { createdAt: "desc" } }),
      prisma.jobListing.findMany({ where: { status: "pending_review" }, orderBy: { createdAt: "desc" } }),
      prisma.rentalListing.findMany({ where: { status: "pending_review" }, orderBy: { createdAt: "desc" } }),
      prisma.transportSchedule.findMany({ where: { status: "pending_review" }, orderBy: { createdAt: "desc" } }),
      prisma.tourismSpot.findMany({ where: { status: "pending_review" }, orderBy: { createdAt: "desc" } }),
      prisma.community.findMany({ where: { status: "pending_review" }, orderBy: { createdAt: "desc" } }),
      prisma.freelanceService.findMany({ where: { status: "pending_review" }, orderBy: { createdAt: "desc" } }),
      prisma.photoSubmissionRequest.findMany({ orderBy: { createdAt: "desc" }, take: 30 }),
      prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 35 }),
      prisma.directoryListing.groupBy({
        by: ["category"],
        where: { status: "approved" },
        _count: { category: true },
        orderBy: { _count: { category: "desc" } },
      }),
      prisma.posSale.findMany({
        where: { status: "completed" },
        select: { createdAt: true, grandTotal: true, cgstTotal: true, sgstTotal: true, counterId: true, tenantId: true },
        orderBy: { createdAt: "asc" },
      }),
      prisma.user.count({ where: { status: "pending_review", autoDeleteAt: { lt: nowDate } } }),
      prisma.directoryListing.count({ where: { status: "pending_review", autoDeleteAt: { lt: nowDate } } }),
      prisma.directoryListing.count({ where: { status: "approved" } }),
      prisma.marketplaceItem.count({ where: { status: "approved" } }),
      prisma.jobListing.count({ where: { status: "approved" } }),
      prisma.rentalListing.count({ where: { status: "approved" } }),
      prisma.transportSchedule.count({ where: { status: "approved" } }),
      prisma.tourismSpot.count({ where: { status: "approved" } }),
      prisma.community.count({ where: { status: "approved" } }),
      prisma.directoryListing.findMany({
        where: { status: "approved" },
        select: { id: true, slug: true, name: true, category: true, tenantId: true },
        orderBy: { name: "asc" },
      }),
      prisma.shopAd.count({ where: { isActive: true } }),
      prisma.shopAd.aggregate({ _sum: { amountInr: true } }),
      prisma.adInquiry.count({ where: { status: "awaiting_email" } }),
      prisma.tenant.findMany({
        select: { id: true, slug: true, name: true, gstin: true },
        orderBy: { name: "asc" },
      }),
    ]);

    const users = usersRaw.map(mapUserRow);
    const pendingDirectory = pendingDirRaw.map(mapDirectoryRow);
    const dailyBillingMap = new Map<string, { date: string; revenue: number; gst: number; bills: number }>();
    let totalPosGmv = 0;
    let totalPosGst = 0;
    for (const s of posSalesRaw) {
      const day = s.createdAt.toISOString().slice(5, 10);
      const gst = s.cgstTotal + s.sgstTotal;
      totalPosGmv += s.grandTotal;
      totalPosGst += gst;
      const cur = dailyBillingMap.get(day) || { date: day, revenue: 0, gst: 0, bills: 0 };
      cur.revenue = Number((cur.revenue + s.grandTotal).toFixed(2));
      cur.gst = Number((cur.gst + gst).toFixed(2));
      cur.bills += 1;
      dailyBillingMap.set(day, cur);
    }

    return NextResponse.json({
      settings,
      plans: plansRaw.map(mapPlanRow),
      metrics: {
        totalUsers: users.length,
        pendingUsers: users.filter((u) => u.status === "pending_review").length,
        businessRequests: users.filter((u) => u.businessRequestStatus === "pending").length,
        approvedDirectory: approvedDir,
        approvedMarketplace: approvedMkt,
        approvedJobs,
        approvedRentals: approvedRen,
        approvedTransport: approvedTr,
        approvedTourism: approvedTour,
        approvedCommunities: approvedComm,
        totalPosBills: posSalesRaw.length,
        totalPosGmv: Number(totalPosGmv.toFixed(2)),
        totalPosGst: Number(totalPosGst.toFixed(2)),
        activeShopAds,
        totalAdRevenueInr: Number(adRevenueAgg._sum.amountInr ?? 0),
        pendingAdInquiries,
        expiredUnapproved: expiredUsersCount + expiredDirCount,
        totalPendingModeration:
          users.filter((u) => u.status === "pending_review").length +
          pendingDirectory.length +
          pendingMktRaw.length +
          pendingJobsRaw.length +
          pendingRenRaw.length +
          pendingTrRaw.length +
          pendingTourRaw.length +
          pendingCommRaw.length +
          pendingFreeRaw.length,
      },
      charts: {
        directoryByCategory: dirCatRaw
          .map((r) => ({ category: r.category, count: r._count.category }))
          .slice(0, 8),
        dailyBilling: Array.from(dailyBillingMap.values()),
      },
      users,
      queues: {
        directory: pendingDirectory,
        marketplace: pendingMktRaw.map((r) => ({
          id: r.id,
          title: r.title,
          category: r.category,
          priceInr: r.priceInr,
          sellerName: r.sellerName,
          location: r.location,
          status: r.status,
          createdAt: toIso(r.createdAt),
        })),
        jobs: pendingJobsRaw.map((r) => ({
          id: r.id,
          title: r.title,
          companyName: r.companyName,
          workMode: r.workMode,
          salaryText: r.salaryText,
          createdAt: toIso(r.createdAt),
        })),
        rentals: pendingRenRaw.map((r) => ({
          id: r.id,
          title: r.title,
          category: r.category,
          bookingMode: r.bookingMode,
          ownerName: r.ownerName,
          createdAt: toIso(r.createdAt),
        })),
        transport: pendingTrRaw.map((r) => ({
          id: r.id,
          routeName: r.routeName,
          serviceType: r.serviceType,
          origin: r.origin,
          destination: r.destination,
          createdAt: toIso(r.createdAt),
        })),
        tourism: pendingTourRaw.map((r) => ({
          id: r.id,
          name: r.name,
          spotType: r.spotType,
          summary: r.summary,
          createdAt: toIso(r.createdAt),
        })),
        communities: pendingCommRaw.map((r) => ({
          id: r.id,
          name: r.name,
          category: r.category,
          wardOrArea: r.wardOrArea,
          createdAt: toIso(r.createdAt),
        })),
        freelance: pendingFreeRaw.map((r) => ({
          id: r.id,
          title: r.title,
          category: r.category,
          userId: r.userId,
          createdAt: toIso(r.createdAt),
        })),
      },
      photoRequests: photoRequestsRaw.map((r) => ({
        id: r.id,
        refCode: r.refCode,
        entityType: r.entityType,
        entityName: r.entityName,
        subjectLine: r.subjectLine,
        targetEmail: r.targetEmail,
        status: r.status,
        createdAt: toIso(r.createdAt),
      })),
      auditLogs: auditLogsRaw.map((r) => ({
        id: r.id,
        actorEmail: r.actorEmail || "system",
        action: r.action,
        targetType: r.targetType,
        targetId: r.targetId,
        details: safeJsonParse<Record<string, unknown>>(r.details, {}),
        createdAt: toIso(r.createdAt),
      })),
      tenants: tenantsRaw,
      allDirectoryBusinesses: allDirBizRaw,
    });
  }

  const db = getSqliteDb();
  const plans = db
    .prepare("SELECT * FROM subscription_plans ORDER BY sort_order ASC")
    .all()
    .map(mapPlanRow);

  const users = db
    .prepare("SELECT * FROM users ORDER BY created_at DESC")
    .all()
    .map(mapUserRow);

  const pendingDirectory = db
    .prepare("SELECT * FROM directory_listings WHERE status = 'pending_review' ORDER BY created_at DESC")
    .all()
    .map(mapDirectoryRow);

  const pendingMarketplace = db
    .prepare("SELECT * FROM marketplace_items WHERE status = 'pending_review' ORDER BY created_at DESC")
    .all()
    .map((r) => ({
      id: String(r.id),
      title: String(r.title),
      category: String(r.category),
      priceInr: Number(r.price_inr),
      sellerName: String(r.seller_name),
      location: String(r.location),
      status: String(r.status),
      createdAt: String(r.created_at),
    }));

  const pendingJobs = db
    .prepare("SELECT * FROM job_listings WHERE status = 'pending_review' ORDER BY created_at DESC")
    .all()
    .map((r) => ({
      id: String(r.id),
      title: String(r.title),
      companyName: String(r.company_name),
      workMode: String(r.work_mode),
      salaryText: String(r.salary_text),
      createdAt: String(r.created_at),
    }));

  const pendingRentals = db
    .prepare("SELECT * FROM rental_listings WHERE status = 'pending_review' ORDER BY created_at DESC")
    .all()
    .map((r) => ({
      id: String(r.id),
      title: String(r.title),
      category: String(r.category),
      bookingMode: String(r.booking_mode),
      ownerName: String(r.owner_name),
      createdAt: String(r.created_at),
    }));

  const pendingTransport = db
    .prepare("SELECT * FROM transport_schedules WHERE status = 'pending_review' ORDER BY created_at DESC")
    .all()
    .map((r) => ({
      id: String(r.id),
      routeName: String(r.route_name),
      serviceType: String(r.service_type),
      origin: String(r.origin),
      destination: String(r.destination),
      createdAt: String(r.created_at),
    }));

  const pendingTourism = db
    .prepare("SELECT * FROM tourism_spots WHERE status = 'pending_review' ORDER BY created_at DESC")
    .all()
    .map((r) => ({
      id: String(r.id),
      name: String(r.name),
      spotType: String(r.spot_type),
      summary: String(r.summary),
      createdAt: String(r.created_at),
    }));

  const pendingCommunities = db
    .prepare("SELECT * FROM communities WHERE status = 'pending_review' ORDER BY created_at DESC")
    .all()
    .map((r) => ({
      id: String(r.id),
      name: String(r.name),
      category: String(r.category),
      wardOrArea: String(r.ward_or_area),
      createdAt: String(r.created_at),
    }));

  const pendingFreelance = db
    .prepare("SELECT * FROM freelance_services WHERE status = 'pending_review' ORDER BY created_at DESC")
    .all()
    .map((r) => ({
      id: String(r.id),
      title: String(r.title),
      category: String(r.category),
      userId: String(r.user_id),
      createdAt: String(r.created_at),
    }));

  const photoRequests = db
    .prepare("SELECT * FROM photo_submission_requests ORDER BY created_at DESC LIMIT 30")
    .all()
    .map((r) => ({
      id: String(r.id),
      refCode: String(r.ref_code),
      entityType: String(r.entity_type),
      entityName: String(r.entity_name),
      subjectLine: String(r.subject_line),
      targetEmail: String(r.target_email),
      status: String(r.status),
      createdAt: String(r.created_at),
    }));

  const auditLogs = db
    .prepare("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 35")
    .all()
    .map((r) => ({
      id: String(r.id),
      actorEmail: r.actor_email ? String(r.actor_email) : "system",
      action: String(r.action),
      targetType: String(r.target_type),
      targetId: r.target_id ? String(r.target_id) : null,
      details: safeJsonParse<Record<string, unknown>>(r.details, {}),
      createdAt: String(r.created_at),
    }));

  const directoryByCat = db
    .prepare("SELECT category, COUNT(*) as count FROM directory_listings WHERE status = 'approved' GROUP BY category ORDER BY count DESC")
    .all()
    .map((r) => ({ category: String(r.category), count: Number(r.count) }));

  const posSales = db
    .prepare("SELECT created_at, grand_total, cgst_total, sgst_total, counter_id, tenant_id FROM pos_sales WHERE status = 'completed' ORDER BY created_at ASC")
    .all();

  const dailyBillingMap = new Map<string, { date: string; revenue: number; gst: number; bills: number }>();
  let totalPosGmv = 0;
  let totalPosGst = 0;
  for (const s of posSales) {
    const day = String(s.created_at).slice(5, 10);
    const gt = Number(s.grand_total);
    const gst = Number(s.cgst_total) + Number(s.sgst_total);
    totalPosGmv += gt;
    totalPosGst += gst;
    const cur = dailyBillingMap.get(day) || { date: day, revenue: 0, gst: 0, bills: 0 };
    cur.revenue = Number((cur.revenue + gt).toFixed(2));
    cur.gst = Number((cur.gst + gst).toFixed(2));
    cur.bills += 1;
    dailyBillingMap.set(day, cur);
  }

  const nowIso = new Date().toISOString();
  const expiredUnapproved =
    Number(db.prepare("SELECT COUNT(*) as c FROM users WHERE status = 'pending_review' AND auto_delete_at IS NOT NULL AND auto_delete_at < ?").get(nowIso)?.c ?? 0) +
    Number(db.prepare("SELECT COUNT(*) as c FROM directory_listings WHERE status = 'pending_review' AND auto_delete_at IS NOT NULL AND auto_delete_at < ?").get(nowIso)?.c ?? 0);

  const countApproved = (table: string) =>
    Number(db.prepare(`SELECT COUNT(*) as c FROM ${table} WHERE status = 'approved'`).get()?.c ?? 0);

  const allDirectoryBusinesses = db
    .prepare(
      "SELECT id, slug, name, category, tenant_id FROM directory_listings WHERE status = 'approved' ORDER BY name ASC"
    )
    .all()
    .map((r) => ({
      id: String(r.id),
      slug: String(r.slug),
      name: String(r.name),
      category: String(r.category),
      tenantId: r.tenant_id ? String(r.tenant_id) : null,
    }));

  const activeShopAds = Number(
    db.prepare("SELECT COUNT(*) as c FROM shop_ads WHERE is_active = 1").get()?.c ?? 0
  );
  const totalAdRevenueInr = Number(
    db.prepare("SELECT COALESCE(SUM(amount_inr), 0) as s FROM shop_ads").get()?.s ?? 0
  );
  const pendingAdInquiries = Number(
    db.prepare("SELECT COUNT(*) as c FROM ad_inquiries WHERE status = 'awaiting_email'").get()?.c ?? 0
  );

  return NextResponse.json({
    settings,
    plans,
    metrics: {
      totalUsers: users.length,
      pendingUsers: users.filter((u) => u.status === "pending_review").length,
      businessRequests: users.filter((u) => u.businessRequestStatus === "pending").length,
      approvedDirectory: countApproved("directory_listings"),
      approvedMarketplace: countApproved("marketplace_items"),
      approvedJobs: countApproved("job_listings"),
      approvedRentals: countApproved("rental_listings"),
      approvedTransport: countApproved("transport_schedules"),
      approvedTourism: countApproved("tourism_spots"),
      approvedCommunities: countApproved("communities"),
      totalPosBills: posSales.length,
      totalPosGmv: Number(totalPosGmv.toFixed(2)),
      totalPosGst: Number(totalPosGst.toFixed(2)),
      activeShopAds,
      totalAdRevenueInr,
      pendingAdInquiries,
      expiredUnapproved,
      totalPendingModeration:
        users.filter((u) => u.status === "pending_review").length +
        pendingDirectory.length +
        pendingMarketplace.length +
        pendingJobs.length +
        pendingRentals.length +
        pendingTransport.length +
        pendingTourism.length +
        pendingCommunities.length +
        pendingFreelance.length,
    },
    charts: {
      directoryByCategory: directoryByCat.slice(0, 8),
      dailyBilling: Array.from(dailyBillingMap.values()),
    },
    users,
    queues: {
      directory: pendingDirectory,
      marketplace: pendingMarketplace,
      jobs: pendingJobs,
      rentals: pendingRentals,
      transport: pendingTransport,
      tourism: pendingTourism,
      communities: pendingCommunities,
      freelance: pendingFreelance,
    },
    photoRequests,
    auditLogs,
    tenants: db.prepare("SELECT * FROM tenants ORDER BY name ASC").all(),
    allDirectoryBusinesses,
  });
}
