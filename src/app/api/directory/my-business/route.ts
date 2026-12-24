import { NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb, safeJsonParse } from "@/lib/db/sqlite-engine";
import { logAudit } from "@/lib/db/helpers";
import {
  ensureTenantForDirectoryListing,
  evaluatePosAccess,
  syncPageProductsToPos,
} from "@/lib/pos/access";
import { getSession, isAdminRole, sanitizeText } from "@/lib/security";

const MyBusinessProductsSchema = z.object({
  listingId: z.string().min(1),
  productsText: z.string().max(1500).optional(),
  items: z
    .array(
      z.object({
        name: z.string().min(1).max(120),
        price: z.number().positive().optional(),
        unit: z.enum(["pcs", "kg", "g", "l", "ml", "box"]).optional(),
        gstRate: z.number().min(0).max(28).optional(),
        stockQty: z.number().nonnegative().optional(),
      })
    )
    .optional(),
});

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  const access = await evaluatePosAccess(session);
  return NextResponse.json({ access });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const parsed = MyBusinessProductsSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid product input." }, { status: 400 });
  }

  const incomingStructured = parsed.data.items || [];
  const incomingText = (parsed.data.productsText || "")
    .split(",")
    .map((s) => sanitizeText(s, 100))
    .filter(Boolean)
    .map((name) => ({ name }));

  const combinedItems = [...incomingStructured, ...incomingText];
  if (combinedItems.length === 0) {
    return NextResponse.json({ error: "Please enter at least one product or item." }, { status: 400 });
  }

  let listing: {
    id: string;
    ownerId: string | null;
    tenantId: string | null;
    category: string;
    products: string[];
  } | null = null;
  let userRole = session.role as string;
  let userTenantId: string | null = null;

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const [rawListing, rawUser] = await Promise.all([
      prisma.directoryListing.findUnique({ where: { id: parsed.data.listingId } }),
      prisma.user.findUnique({
        where: { id: session.userId },
        select: { id: true, role: true, tenantId: true },
      }),
    ]);
    if (rawListing) {
      listing = {
        id: rawListing.id,
        ownerId: rawListing.ownerId,
        tenantId: rawListing.tenantId,
        category: rawListing.category,
        products: safeJsonParse<string[]>(rawListing.products, []),
      };
    }
    if (rawUser) {
      userRole = rawUser.role;
      userTenantId = rawUser.tenantId;
    }
  } else {
    const db = getSqliteDb();
    const rawListing = db
      .prepare("SELECT * FROM directory_listings WHERE id = ?")
      .get(parsed.data.listingId);
    const rawUser = db.prepare("SELECT id, role, tenant_id FROM users WHERE id = ?").get(session.userId);
    if (rawListing) {
      listing = {
        id: String(rawListing.id),
        ownerId: rawListing.owner_id ? String(rawListing.owner_id) : null,
        tenantId: rawListing.tenant_id ? String(rawListing.tenant_id) : null,
        category: String(rawListing.category || "General"),
        products: safeJsonParse<string[]>(rawListing.products, []),
      };
    }
    if (rawUser) {
      userRole = String(rawUser.role);
      userTenantId = rawUser.tenant_id ? String(rawUser.tenant_id) : null;
    }
  }

  if (!listing) {
    return NextResponse.json({ error: "Business page not found." }, { status: 404 });
  }

  const isOwner =
    listing.ownerId === session.userId ||
    (userTenantId && listing.tenantId && userTenantId === listing.tenantId);

  if (!isOwner && !isAdminRole(session.role)) {
    return NextResponse.json(
      { error: "You can only edit products for your own shop page." },
      { status: 403 }
    );
  }

  const mergedNames = Array.from(
    new Set(
      [...listing.products, ...combinedItems.map((i) => sanitizeText(i.name, 100))].filter(Boolean)
    )
  );

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    await prisma.directoryListing.update({
      where: { id: parsed.data.listingId },
      data: { products: mergedNames },
    });
  } else {
    const db = getSqliteDb();
    const now = new Date().toISOString();
    db.prepare("UPDATE directory_listings SET products = ?, updated_at = ? WHERE id = ?").run(
      JSON.stringify(mergedNames),
      now,
      parsed.data.listingId
    );
  }

  let syncedCount = 0;
  let tenantId = listing.tenantId;

  if (userRole === "MANAGER" || userRole === "CASHIER" || isAdminRole(userRole)) {
    if (!tenantId) {
      tenantId = await ensureTenantForDirectoryListing(parsed.data.listingId, session.userId);
    }
    if (tenantId) {
      syncedCount = await syncPageProductsToPos(
        tenantId,
        combinedItems,
        listing.category || "General"
      );
    }
  }

  await logAudit({
    actorId: session.userId,
    actorEmail: session.email,
    action: "BUSINESS_PRODUCTS_ADDED",
    targetType: "directory",
    targetId: parsed.data.listingId,
    details: { addedNames: combinedItems.map((i) => i.name), syncedToPos: syncedCount },
  });

  return NextResponse.json({
    ok: true,
    products: mergedNames,
    syncedToPos: syncedCount,
    tenantId,
    access: await evaluatePosAccess(session),
  });
}
