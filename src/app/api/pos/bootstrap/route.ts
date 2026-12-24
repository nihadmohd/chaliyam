import { NextResponse } from "next/server";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb, safeJsonParse } from "@/lib/db/sqlite-engine";
import { mapPosProductRow, mapPosSaleRow, toIso, toOptIso } from "@/lib/db/helpers";
import { ensureTenantForDirectoryListing, evaluatePosAccess } from "@/lib/pos/access";
import { getSession } from "@/lib/security";

export async function GET(req: Request) {
  const session = await getSession();
  const access = await evaluatePosAccess(session);

  if (!access.allowed) {
    const status = access.reason === "UNAUTHENTICATED" ? 401 : 403;
    return NextResponse.json(
      { error: access.message, reason: access.reason, access },
      { status }
    );
  }

  const { searchParams } = new URL(req.url);
  const requestedTenant = searchParams.get("tenantId");
  const requestedDirectoryId = searchParams.get("directoryId");

  let tenantId = access.tenantId!;
  if (access.isAdmin) {
    if (requestedDirectoryId) {
      const ensured = await ensureTenantForDirectoryListing(requestedDirectoryId);
      if (ensured) tenantId = ensured;
    } else if (requestedTenant) {
      tenantId = requestedTenant;
    }
  }

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, slug: true, name: true, gstin: true, phone: true, address: true },
    });

    if (!tenant) {
      return NextResponse.json({ error: "Store POS tenant not found." }, { status: 404 });
    }

    const [
      productsRaw,
      batchesRaw,
      suppliersRaw,
      purchasesRaw,
      ledgerRaw,
      customersRaw,
      offersRaw,
      salesRaw,
      availableTenants,
      allDirectoryBusinesses,
      linkedListing,
    ] = await Promise.all([
      prisma.posProduct.findMany({ where: { tenantId, isActive: true }, orderBy: { name: "asc" } }),
      prisma.posBatch.findMany({ where: { tenantId }, orderBy: { expiryDate: "asc" } }),
      prisma.posSupplier.findMany({ where: { tenantId }, orderBy: { name: "asc" } }),
      prisma.posPurchase.findMany({ where: { tenantId }, orderBy: { invoiceDate: "desc" }, take: 50 }),
      prisma.posLedgerEntry.findMany({ where: { tenantId }, orderBy: { createdAt: "desc" }, take: 80 }),
      prisma.posCustomer.findMany({ where: { tenantId }, orderBy: { totalSpent: "desc" }, take: 100 }),
      prisma.posOffer.findMany({ where: { tenantId }, orderBy: { createdAt: "desc" } }),
      prisma.posSale.findMany({ where: { tenantId }, orderBy: { createdAt: "desc" }, take: 100 }),
      access.isAdmin
        ? prisma.tenant.findMany({
            where: { isActive: true },
            select: { id: true, slug: true, name: true },
            orderBy: { name: "asc" },
          })
        : Promise.resolve([tenant]),
      access.isAdmin
        ? prisma.directoryListing.findMany({
            where: { status: "approved" },
            select: { id: true, slug: true, name: true, category: true, tenantId: true },
            orderBy: { name: "asc" },
          })
        : Promise.resolve([]),
      prisma.directoryListing.findFirst({
        where: { tenantId },
        select: { id: true, slug: true, name: true },
      }),
    ]);

    return NextResponse.json({
      authenticated: true,
      isAdmin: access.isAdmin,
      role: access.role,
      tenantId,
      tenant,
      linkedListing,
      availableTenants,
      allDirectoryBusinesses,
      products: productsRaw.map(mapPosProductRow),
      batches: batchesRaw.map((b) => ({
        id: b.id,
        productId: b.productId,
        batchNumber: b.batchNumber,
        expiryDate: toOptIso(b.expiryDate),
        qty: b.qty,
        purchaseRate: b.purchaseRate,
        sellingRate: b.sellingRate,
      })),
      suppliers: suppliersRaw.map((s) => ({
        id: s.id,
        name: s.name,
        gstin: s.gstin,
        phone: s.phone,
        email: s.email,
        address: s.address,
        balanceDue: s.balanceDue,
      })),
      purchases: purchasesRaw.map((p) => ({
        id: p.id,
        supplierId: p.supplierId,
        invoiceNumber: p.invoiceNumber,
        invoiceDate: toIso(p.invoiceDate),
        taxableAmount: p.taxableAmount,
        cgstAmount: p.cgstAmount,
        sgstAmount: p.sgstAmount,
        igstAmount: p.igstAmount,
        totalAmount: p.totalAmount,
        paidAmount: p.paidAmount,
        items: safeJsonParse<Array<{ name: string; qty: number; rate: number; gstRate: number }>>(
          p.items,
          []
        ),
        status: p.status,
      })),
      ledger: ledgerRaw.map((l) => ({
        id: l.id,
        supplierId: l.supplierId,
        type: l.type,
        amount: l.amount,
        reference: l.reference,
        note: l.note,
        createdAt: toIso(l.createdAt),
      })),
      customers: customersRaw.map((c) => ({
        id: c.id,
        phone: c.phone,
        name: c.name,
        email: c.email,
        loyaltyPoints: c.loyaltyPoints,
        totalSpent: c.totalSpent,
        visitCount: c.visitCount,
        lastVisitAt: toOptIso(c.lastVisitAt),
      })),
      offers: offersRaw.map((o) => ({
        id: o.id,
        name: o.name,
        type: o.type,
        value: o.value,
        minCartValue: o.minCartValue,
        targetCategory: o.targetCategory,
        targetProductId: o.targetProductId,
        isActive: o.isActive,
      })),
      sales: salesRaw.map(mapPosSaleRow),
    });
  }

  const db = getSqliteDb();
  const tenant = db
    .prepare("SELECT id, slug, name, gstin, phone, address FROM tenants WHERE id = ?")
    .get(tenantId);

  if (!tenant) {
    return NextResponse.json({ error: "Store POS tenant not found." }, { status: 404 });
  }

  const products = db
    .prepare("SELECT * FROM pos_products WHERE tenant_id = ? AND is_active = 1 ORDER BY name ASC")
    .all(tenantId)
    .map(mapPosProductRow);

  const batches = db
    .prepare("SELECT * FROM pos_batches WHERE tenant_id = ? ORDER BY expiry_date ASC")
    .all(tenantId)
    .map((b) => ({
      id: String(b.id),
      productId: String(b.product_id),
      batchNumber: String(b.batch_number),
      expiryDate: b.expiry_date ? String(b.expiry_date) : null,
      qty: Number(b.qty),
      purchaseRate: Number(b.purchase_rate),
      sellingRate: Number(b.selling_rate),
    }));

  const suppliers = db
    .prepare("SELECT * FROM pos_suppliers WHERE tenant_id = ? ORDER BY name ASC")
    .all(tenantId)
    .map((s) => ({
      id: String(s.id),
      name: String(s.name),
      gstin: s.gstin ? String(s.gstin) : null,
      phone: String(s.phone),
      email: s.email ? String(s.email) : null,
      address: s.address ? String(s.address) : null,
      balanceDue: Number(s.balance_due),
    }));

  const purchases = db
    .prepare("SELECT * FROM pos_purchases WHERE tenant_id = ? ORDER BY invoice_date DESC LIMIT 50")
    .all(tenantId)
    .map((p) => ({
      id: String(p.id),
      supplierId: String(p.supplier_id),
      invoiceNumber: String(p.invoice_number),
      invoiceDate: String(p.invoice_date),
      taxableAmount: Number(p.taxable_amount),
      cgstAmount: Number(p.cgst_amount),
      sgstAmount: Number(p.sgst_amount),
      igstAmount: Number(p.igst_amount),
      totalAmount: Number(p.total_amount),
      paidAmount: Number(p.paid_amount),
      items: safeJsonParse<Array<{ name: string; qty: number; rate: number; gstRate: number }>>(
        p.items,
        []
      ),
      status: String(p.status),
    }));

  const ledger = db
    .prepare("SELECT * FROM pos_ledger_entries WHERE tenant_id = ? ORDER BY created_at DESC LIMIT 80")
    .all(tenantId)
    .map((l) => ({
      id: String(l.id),
      supplierId: String(l.supplier_id),
      type: String(l.type),
      amount: Number(l.amount),
      reference: l.reference ? String(l.reference) : null,
      note: l.note ? String(l.note) : null,
      createdAt: String(l.created_at),
    }));

  const customers = db
    .prepare("SELECT * FROM pos_customers WHERE tenant_id = ? ORDER BY total_spent DESC LIMIT 100")
    .all(tenantId)
    .map((c) => ({
      id: String(c.id),
      phone: String(c.phone),
      name: String(c.name),
      email: c.email ? String(c.email) : null,
      loyaltyPoints: Number(c.loyalty_points),
      totalSpent: Number(c.total_spent),
      visitCount: Number(c.visit_count),
      lastVisitAt: c.last_visit_at ? String(c.last_visit_at) : null,
    }));

  const offers = db
    .prepare("SELECT * FROM pos_offers WHERE tenant_id = ? ORDER BY created_at DESC")
    .all(tenantId)
    .map((o) => ({
      id: String(o.id),
      name: String(o.name),
      type: String(o.type),
      value: Number(o.value),
      minCartValue: Number(o.min_cart_value),
      targetCategory: o.target_category ? String(o.target_category) : null,
      targetProductId: o.target_product_id ? String(o.target_product_id) : null,
      isActive: Boolean(o.is_active),
    }));

  const sales = db
    .prepare("SELECT * FROM pos_sales WHERE tenant_id = ? ORDER BY created_at DESC LIMIT 100")
    .all(tenantId)
    .map(mapPosSaleRow);

  const availableTenants = access.isAdmin
    ? db.prepare("SELECT id, slug, name FROM tenants WHERE is_active = 1 ORDER BY name ASC").all()
    : [tenant];

  const allDirectoryBusinesses = access.isAdmin
    ? db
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
        }))
    : [];

  const linkedListing = db
    .prepare("SELECT id, slug, name FROM directory_listings WHERE tenant_id = ? LIMIT 1")
    .get(tenantId);

  return NextResponse.json({
    authenticated: true,
    isAdmin: access.isAdmin,
    role: access.role,
    tenantId,
    tenant,
    linkedListing: linkedListing
      ? {
          id: String(linkedListing.id),
          slug: String(linkedListing.slug),
          name: String(linkedListing.name),
        }
      : null,
    availableTenants,
    allDirectoryBusinesses,
    products,
    batches,
    suppliers,
    purchases,
    ledger,
    customers,
    offers,
    sales,
  });
}
