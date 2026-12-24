import { NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";
import { mapPosProductRow } from "@/lib/db/helpers";
import { evaluatePosAccess } from "@/lib/pos/access";
import { getSession, randomId, sanitizeText } from "@/lib/security";

const ProductSchema = z.object({
  id: z.string().optional(),
  tenantId: z.string().optional(),
  sku: z.string().min(2).max(40),
  barcode: z.string().min(4).max(40),
  name: z.string().min(2).max(120),
  category: z.string().min(2).max(60),
  hsnCode: z.string().min(2).max(12).default("2106"),
  unit: z.enum(["pcs", "kg", "g", "l", "ml", "box"]).default("pcs"),
  isLooseItem: z.boolean().default(false),
  gstRate: z.number().min(0).max(28),
  mrp: z.number().positive(),
  sellingPrice: z.number().positive(),
  purchasePrice: z.number().nonnegative(),
  reorderLevel: z.number().nonnegative().default(10),
  stockQty: z.number().nonnegative().default(0),
  batchNumber: z.string().max(40).optional(),
  expiryDate: z.string().optional().nullable(),
});

export async function POST(req: Request) {
  const session = await getSession();
  const access = await evaluatePosAccess(session);
  if (!access.allowed) {
    return NextResponse.json(
      { error: access.message },
      { status: access.reason === "UNAUTHENTICATED" ? 401 : 403 }
    );
  }
  const parsed = ProductSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid product details.", details: parsed.error.flatten() }, { status: 400 });
  }
  const tenantId =
    access.isAdmin && parsed.data.tenantId ? parsed.data.tenantId : access.tenantId!;
  const d = parsed.data;
  const id = d.id || randomId("prod");

  try {
    if (isPostgresEnabled()) {
      const prisma = await getPrisma();
      const cleanSku = sanitizeText(d.sku, 40);
      const cleanBarcode = sanitizeText(d.barcode, 40);
      const cleanName = sanitizeText(d.name, 120);
      const cleanCat = sanitizeText(d.category, 60);
      const cleanHsn = sanitizeText(d.hsnCode, 12);

      if (d.id) {
        const updated = await prisma.posProduct.updateMany({
          where: { id: d.id, tenantId },
          data: {
            sku: cleanSku,
            barcode: cleanBarcode,
            name: cleanName,
            category: cleanCat,
            hsnCode: cleanHsn,
            unit: d.unit,
            isLooseItem: d.isLooseItem,
            gstRate: d.gstRate,
            mrp: d.mrp,
            sellingPrice: d.sellingPrice,
            purchasePrice: d.purchasePrice,
            reorderLevel: d.reorderLevel,
            stockQty: d.stockQty,
          },
        });
        if (updated.count === 0) {
          return NextResponse.json({ error: "Product not found for this store." }, { status: 404 });
        }
      } else {
        await prisma.posProduct.create({
          data: {
            id,
            tenantId,
            sku: cleanSku,
            barcode: cleanBarcode,
            name: cleanName,
            category: cleanCat,
            hsnCode: cleanHsn,
            unit: d.unit,
            isLooseItem: d.isLooseItem,
            gstRate: d.gstRate,
            mrp: d.mrp,
            sellingPrice: d.sellingPrice,
            purchasePrice: d.purchasePrice,
            reorderLevel: d.reorderLevel,
            stockQty: d.stockQty,
            trackBatches: true,
            isActive: true,
          },
        });
      }

      if (d.batchNumber && d.batchNumber.trim()) {
        const parsedExp = d.expiryDate ? new Date(d.expiryDate) : null;
        const expiryDate = parsedExp && !Number.isNaN(parsedExp.getTime()) ? parsedExp : null;
        await prisma.posBatch.create({
          data: {
            id: randomId("bat"),
            tenantId,
            productId: id,
            batchNumber: sanitizeText(d.batchNumber, 40),
            expiryDate,
            qty: d.stockQty,
            purchaseRate: d.purchasePrice,
            sellingRate: d.sellingPrice,
          },
        });
      }

      const row = await prisma.posProduct.findUnique({ where: { id } });
      return NextResponse.json(
        { ok: true, product: row ? mapPosProductRow(row) : null },
        { status: 201 }
      );
    }

    const db = getSqliteDb();
    const now = new Date().toISOString();
    if (d.id) {
      db.prepare(`
        UPDATE pos_products
        SET sku = ?, barcode = ?, name = ?, category = ?, hsn_code = ?, unit = ?,
            is_loose_item = ?, gst_rate = ?, mrp = ?, selling_price = ?, purchase_price = ?,
            reorder_level = ?, stock_qty = ?, updated_at = ?
        WHERE id = ? AND tenant_id = ?
      `).run(
        sanitizeText(d.sku, 40),
        sanitizeText(d.barcode, 40),
        sanitizeText(d.name, 120),
        sanitizeText(d.category, 60),
        sanitizeText(d.hsnCode, 12),
        d.unit,
        d.isLooseItem ? 1 : 0,
        d.gstRate,
        d.mrp,
        d.sellingPrice,
        d.purchasePrice,
        d.reorderLevel,
        d.stockQty,
        now,
        d.id,
        tenantId
      );
    } else {
      db.prepare(`
        INSERT INTO pos_products (
          id, tenant_id, sku, barcode, name, category, hsn_code, unit,
          is_loose_item, gst_rate, mrp, selling_price, purchase_price,
          reorder_level, stock_qty, track_batches, is_active, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)
      `).run(
        id,
        tenantId,
        sanitizeText(d.sku, 40),
        sanitizeText(d.barcode, 40),
        sanitizeText(d.name, 120),
        sanitizeText(d.category, 60),
        sanitizeText(d.hsnCode, 12),
        d.unit,
        d.isLooseItem ? 1 : 0,
        d.gstRate,
        d.mrp,
        d.sellingPrice,
        d.purchasePrice,
        d.reorderLevel,
        d.stockQty,
        now,
        now
      );
    }

    if (d.batchNumber && d.batchNumber.trim()) {
      db.prepare(`
        INSERT INTO pos_batches (id, tenant_id, product_id, batch_number, expiry_date, qty, purchase_rate, selling_rate, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        randomId("bat"),
        tenantId,
        id,
        sanitizeText(d.batchNumber, 40),
        d.expiryDate || null,
        d.stockQty,
        d.purchasePrice,
        d.sellingPrice,
        now
      );
    }

    const row = db.prepare("SELECT * FROM pos_products WHERE id = ?").get(id);
    return NextResponse.json({ ok: true, product: row ? mapPosProductRow(row) : null }, { status: 201 });
  } catch (err) {
    const isUniqueErr =
      (err instanceof Error && err.message.includes("UNIQUE")) ||
      (typeof err === "object" && err !== null && "code" in err && (err as { code?: string }).code === "P2002");
    return NextResponse.json(
      { error: isUniqueErr ? "SKU or Barcode already exists in this store." : "Failed to save product." },
      { status: 409 }
    );
  }
}
