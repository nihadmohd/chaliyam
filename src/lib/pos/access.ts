import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb, safeJsonParse } from "@/lib/db/sqlite-engine";
import { isAdminRole, randomId, sanitizeText, slugify, type SessionPayload } from "@/lib/security";

export type PosAccessReason =
  | "OK"
  | "UNAUTHENTICATED"
  | "ACCOUNT_PENDING"
  | "NOT_BUSINESS_USER"
  | "NO_BUSINESS_PAGE"
  | "NO_PRODUCTS";

export interface PosListingSummary {
  id: string;
  slug: string;
  name: string;
  category: string;
  status: string;
  tenantId: string | null;
  products: string[];
}

export interface PosAccessResult {
  allowed: boolean;
  reason: PosAccessReason;
  isAdmin: boolean;
  userId: string | null;
  userEmail: string | null;
  userName: string | null;
  role: string | null;
  tenantId: string | null;
  businessRequestStatus: string;
  listings: PosListingSummary[];
  pageProductCount: number;
  posProductCount: number;
  message: string;
}

export async function ensureTenantForDirectoryListing(
  listingId: string,
  ownerUserId?: string | null
): Promise<string | null> {
  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const listing = await prisma.directoryListing.findUnique({ where: { id: listingId } });
    if (!listing) return null;

    let tenantId = listing.tenantId || null;
    if (tenantId) {
      const existingTenant = await prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { id: true },
      });
      if (!existingTenant) tenantId = null;
    }

    if (!tenantId) {
      const listingSlug = listing.slug || slugify(listing.name) || randomId("store");
      const bySlug = await prisma.tenant.findUnique({
        where: { slug: listingSlug },
        select: { id: true },
      });
      if (bySlug) {
        tenantId = bySlug.id;
      } else {
        tenantId = randomId("tenant");
        await prisma.tenant.create({
          data: {
            id: tenantId,
            slug: listingSlug,
            name: sanitizeText(listing.name, 160),
            gstin: null,
            phone: listing.phone,
            address: listing.address,
            isActive: true,
          },
        });
      }
      await prisma.directoryListing.update({
        where: { id: listingId },
        data: { tenantId },
      });
    }

    const targetOwner = ownerUserId || listing.ownerId;
    if (targetOwner) {
      await prisma.user.updateMany({
        where: {
          id: targetOwner,
          tenantId: null,
          role: { in: ["MANAGER", "CASHIER"] },
        },
        data: { tenantId },
      });
    }
    return tenantId;
  }

  const db = getSqliteDb();
  const listing = db
    .prepare("SELECT * FROM directory_listings WHERE id = ?")
    .get(listingId);
  if (!listing) return null;

  let tenantId = listing.tenant_id ? String(listing.tenant_id) : null;
  const now = new Date().toISOString();

  if (tenantId) {
    const existingTenant = db.prepare("SELECT id FROM tenants WHERE id = ?").get(tenantId);
    if (!existingTenant) tenantId = null;
  }

  if (!tenantId) {
    const listingSlug = String(listing.slug || slugify(String(listing.name)) || randomId("store"));
    const bySlug = db.prepare("SELECT id FROM tenants WHERE slug = ?").get(listingSlug);
    if (bySlug) {
      tenantId = String(bySlug.id);
    } else {
      tenantId = randomId("tenant");
      db.prepare(`
        INSERT INTO tenants (id, slug, name, gstin, phone, address, is_active, created_at, updated_at)
        VALUES (?, ?, ?, NULL, ?, ?, 1, ?, ?)
      `).run(
        tenantId,
        listingSlug,
        sanitizeText(String(listing.name), 160),
        listing.phone ? String(listing.phone) : null,
        listing.address ? String(listing.address) : null,
        now,
        now
      );
    }

    db.prepare("UPDATE directory_listings SET tenant_id = ?, updated_at = ? WHERE id = ?").run(
      tenantId,
      now,
      listingId
    );
  }

  const targetOwner = ownerUserId || (listing.owner_id ? String(listing.owner_id) : null);
  if (targetOwner) {
    db.prepare(
      "UPDATE users SET tenant_id = COALESCE(tenant_id, ?), updated_at = ? WHERE id = ? AND role IN ('MANAGER', 'CASHIER')"
    ).run(tenantId, now, targetOwner);
  }

  return tenantId;
}

export async function syncPageProductsToPos(
  tenantId: string,
  items: Array<{ name: string; price?: number; unit?: string; gstRate?: number; stockQty?: number }>,
  category: string = "General"
): Promise<number> {
  const allowedUnits = new Set(["pcs", "kg", "g", "l", "ml", "box"]);

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const existingRows = await prisma.posProduct.findMany({
      where: { tenantId },
      select: { name: true },
    });
    const existingNames = new Set(existingRows.map((r) => r.name.trim().toLowerCase()));
    const toCreate: Array<{
      id: string;
      tenantId: string;
      sku: string;
      barcode: string;
      name: string;
      category: string;
      hsnCode: string;
      unit: string;
      isLooseItem: boolean;
      gstRate: number;
      mrp: number;
      sellingPrice: number;
      purchasePrice: number;
      reorderLevel: number;
      stockQty: number;
      trackBatches: boolean;
      isActive: boolean;
    }> = [];

    for (const item of items) {
      const cleanName = sanitizeText(item.name, 120);
      if (!cleanName || existingNames.has(cleanName.toLowerCase())) continue;
      existingNames.add(cleanName.toLowerCase());

      const id = randomId("prod");
      const suffix = id.slice(-6).toUpperCase();
      const price = item.price && item.price > 0 ? item.price : 100;
      const unit = item.unit && allowedUnits.has(item.unit) ? item.unit : "pcs";
      toCreate.push({
        id,
        tenantId,
        sku: `SKU-${suffix}`,
        barcode: `290${Date.now().toString().slice(-6)}${Math.floor(1000 + Math.random() * 8999)}`,
        name: cleanName,
        category: sanitizeText(category || "General", 60),
        hsnCode: "2106",
        unit,
        isLooseItem: unit === "kg" || unit === "g",
        gstRate: item.gstRate !== undefined ? item.gstRate : 5,
        mrp: price,
        sellingPrice: price,
        purchasePrice: Number((price * 0.8).toFixed(2)),
        reorderLevel: 5,
        stockQty: item.stockQty !== undefined ? item.stockQty : 20,
        trackBatches: true,
        isActive: true,
      });
    }

    if (toCreate.length > 0) {
      await prisma.posProduct.createMany({ data: toCreate, skipDuplicates: true });
    }
    return toCreate.length;
  }

  const db = getSqliteDb();
  const existingRows = db
    .prepare("SELECT name FROM pos_products WHERE tenant_id = ?")
    .all(tenantId);
  const existingNames = new Set(existingRows.map((r) => String(r.name).trim().toLowerCase()));
  const now = new Date().toISOString();

  const ins = db.prepare(`
    INSERT INTO pos_products (
      id, tenant_id, sku, barcode, name, category, hsn_code, unit,
      is_loose_item, gst_rate, mrp, selling_price, purchase_price,
      reorder_level, stock_qty, track_batches, is_active, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, '2106', ?, ?, ?, ?, ?, ?, 5, ?, 1, 1, ?, ?)
  `);

  let added = 0;
  for (const item of items) {
    const cleanName = sanitizeText(item.name, 120);
    if (!cleanName || existingNames.has(cleanName.toLowerCase())) continue;
    existingNames.add(cleanName.toLowerCase());

    const id = randomId("prod");
    const suffix = id.slice(-6).toUpperCase();
    const sku = `SKU-${suffix}`;
    const barcode = `290${Date.now().toString().slice(-6)}${Math.floor(1000 + Math.random() * 8999)}`;
    const price = item.price && item.price > 0 ? item.price : 100;
    const unit = item.unit && allowedUnits.has(item.unit) ? item.unit : "pcs";
    const isLoose = unit === "kg" || unit === "g" ? 1 : 0;
    const gstRate = item.gstRate !== undefined ? item.gstRate : 5;
    const stockQty = item.stockQty !== undefined ? item.stockQty : 20;

    ins.run(
      id,
      tenantId,
      sku,
      barcode,
      cleanName,
      sanitizeText(category || "General", 60),
      unit,
      isLoose,
      gstRate,
      price,
      price,
      Number((price * 0.8).toFixed(2)),
      stockQty,
      now,
      now
    );
    added++;
  }
  return added;
}

export async function evaluatePosAccess(
  session: SessionPayload | null
): Promise<PosAccessResult> {
  if (!session) {
    return {
      allowed: false,
      reason: "UNAUTHENTICATED",
      isAdmin: false,
      userId: null,
      userEmail: null,
      userName: null,
      role: null,
      tenantId: null,
      businessRequestStatus: "none",
      listings: [],
      pageProductCount: 0,
      posProductCount: 0,
      message:
        "Sign in with an approved Business account (with a shop page and products) or Super Admin account to access the POS terminal.",
    };
  }

  let userStatus = "";
  let role = "";
  let userId = session.userId;
  let userEmail = session.email;
  let userName = session.fullName;
  let userTenantId: string | null = null;
  let businessRequestStatus = "none";
  let listings: PosListingSummary[] = [];
  let adminFirstTenantId: string | null = null;
  let totalPosProductCount = 0;

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const user = await prisma.user.findUnique({ where: { id: session.userId } });
    if (!user || user.status !== "approved") {
      return {
        allowed: false,
        reason: "ACCOUNT_PENDING",
        isAdmin: false,
        userId: session.userId,
        userEmail: session.email,
        userName: session.fullName,
        role: session.role,
        tenantId: null,
        businessRequestStatus: user?.businessRequestStatus || "none",
        listings: [],
        pageProductCount: 0,
        posProductCount: 0,
        message: "Your account is awaiting Admin approval before accessing POS features.",
      };
    }

    userStatus = user.status;
    role = user.role;
    userId = user.id;
    userEmail = user.email;
    userName = user.fullName;
    userTenantId = user.tenantId;
    businessRequestStatus = user.businessRequestStatus || "none";

    const rawListings = await prisma.directoryListing.findMany({
      where: {
        status: { not: "rejected" },
        OR: userTenantId ? [{ ownerId: user.id }, { tenantId: userTenantId }] : [{ ownerId: user.id }],
      },
      select: {
        id: true,
        slug: true,
        name: true,
        category: true,
        status: true,
        tenantId: true,
        products: true,
        createdAt: true,
      },
      orderBy: [{ createdAt: "desc" }],
    });
    rawListings.sort((a, b) => Number(a.status !== "approved") - Number(b.status !== "approved"));

    listings = rawListings.map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      category: r.category,
      status: r.status,
      tenantId: r.tenantId,
      products: safeJsonParse<string[]>(r.products, []),
    }));

    if (isAdminRole(role)) {
      const [firstTenant, posCnt] = await Promise.all([
        prisma.tenant.findFirst({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true } }),
        prisma.posProduct.count(),
      ]);
      adminFirstTenantId = firstTenant?.id || null;
      totalPosProductCount = posCnt;
    }
  } else {
    const db = getSqliteDb();
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(session.userId);
    if (!user || String(user.status) !== "approved") {
      return {
        allowed: false,
        reason: "ACCOUNT_PENDING",
        isAdmin: false,
        userId: session.userId,
        userEmail: session.email,
        userName: session.fullName,
        role: session.role,
        tenantId: null,
        businessRequestStatus: user ? String(user.business_request_status || "none") : "none",
        listings: [],
        pageProductCount: 0,
        posProductCount: 0,
        message: "Your account is awaiting Admin approval before accessing POS features.",
      };
    }

    userStatus = String(user.status);
    role = String(user.role);
    userId = String(user.id);
    userEmail = String(user.email);
    userName = String(user.full_name);
    userTenantId = user.tenant_id ? String(user.tenant_id) : null;
    businessRequestStatus = String(user.business_request_status || "none");

    const listingRows = db
      .prepare(`
        SELECT id, slug, name, category, status, tenant_id, products
        FROM directory_listings
        WHERE (owner_id = ? OR (? IS NOT NULL AND tenant_id = ?))
          AND status != 'rejected'
        ORDER BY CASE WHEN status = 'approved' THEN 0 ELSE 1 END, created_at DESC
      `)
      .all(session.userId, userTenantId, userTenantId);

    listings = listingRows.map((r) => ({
      id: String(r.id),
      slug: String(r.slug),
      name: String(r.name),
      category: String(r.category),
      status: String(r.status),
      tenantId: r.tenant_id ? String(r.tenant_id) : null,
      products: safeJsonParse<string[]>(r.products, []),
    }));

    if (isAdminRole(role)) {
      const firstTenant = db
        .prepare("SELECT id FROM tenants WHERE is_active = 1 ORDER BY name ASC LIMIT 1")
        .get();
      adminFirstTenantId = firstTenant ? String(firstTenant.id) : null;
      totalPosProductCount = Number(db.prepare("SELECT COUNT(*) as c FROM pos_products").get()?.c ?? 0);
    }
  }

  void userStatus;
  const pageProductCount = listings.reduce((sum, l) => sum + l.products.length, 0);

  if (isAdminRole(role)) {
    return {
      allowed: true,
      reason: "OK",
      isAdmin: true,
      userId,
      userEmail,
      userName,
      role,
      tenantId: userTenantId || adminFirstTenantId || "tenant_beevis",
      businessRequestStatus,
      listings,
      pageProductCount,
      posProductCount: totalPosProductCount,
      message: "Super Admin access across all business POS terminals.",
    };
  }

  if (role !== "MANAGER" && role !== "CASHIER") {
    return {
      allowed: false,
      reason: "NOT_BUSINESS_USER",
      isAdmin: false,
      userId,
      userEmail,
      userName,
      role,
      tenantId: userTenantId,
      businessRequestStatus,
      listings,
      pageProductCount,
      posProductCount: 0,
      message:
        "Only approved Business Users (who have created a shop page and added products) or the Super Admin can open the POS terminal.",
    };
  }

  if (listings.length === 0) {
    return {
      allowed: false,
      reason: "NO_BUSINESS_PAGE",
      isAdmin: false,
      userId,
      userEmail,
      userName,
      role,
      tenantId: userTenantId,
      businessRequestStatus,
      listings: [],
      pageProductCount: 0,
      posProductCount: 0,
      message:
        "Create your business page in the Chaliyam Directory and add your products or items to unlock your POS terminal.",
    };
  }

  let tenantId = userTenantId || listings.find((l) => l.tenantId)?.tenantId || null;

  const countTenantProducts = async (tid: string): Promise<number> => {
    if (isPostgresEnabled()) {
      const prisma = await getPrisma();
      return prisma.posProduct.count({ where: { tenantId: tid, isActive: true } });
    }
    const db = getSqliteDb();
    return Number(
      db.prepare("SELECT COUNT(*) as c FROM pos_products WHERE tenant_id = ? AND is_active = 1").get(tid)?.c ?? 0
    );
  };

  let posProductCount = tenantId ? await countTenantProducts(tenantId) : 0;

  if (pageProductCount === 0 && posProductCount === 0) {
    return {
      allowed: false,
      reason: "NO_PRODUCTS",
      isAdmin: false,
      userId,
      userEmail,
      userName,
      role,
      tenantId,
      businessRequestStatus,
      listings,
      pageProductCount: 0,
      posProductCount: 0,
      message: "Add at least one product or item to your business page to activate your POS terminal.",
    };
  }

  if (!tenantId) {
    tenantId = await ensureTenantForDirectoryListing(listings[0].id, userId);
  }

  if (tenantId && posProductCount === 0 && pageProductCount > 0) {
    await syncPageProductsToPos(
      tenantId,
      listings[0].products.map((name) => ({ name })),
      listings[0].category
    );
    posProductCount = await countTenantProducts(tenantId);
  }

  return {
    allowed: Boolean(tenantId),
    reason: tenantId ? "OK" : "NO_BUSINESS_PAGE",
    isAdmin: false,
    userId,
    userEmail,
    userName,
    role,
    tenantId,
    businessRequestStatus,
    listings,
    pageProductCount,
    posProductCount,
    message: "Business POS terminal unlocked.",
  };
}
