import { NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";
import { logAudit } from "@/lib/db/helpers";
import { evaluatePosAccess } from "@/lib/pos/access";
import { getSession, randomId, sanitizeText } from "@/lib/security";

const SaleItemSchema = z.object({
  productId: z.string(),
  name: z.string(),
  hsnCode: z.string().default("2106"),
  qty: z.number().positive(),
  unit: z.string().default("pcs"),
  rate: z.number().nonnegative(),
  cost: z.number().nonnegative().optional(),
  gstRate: z.number().min(0).max(28),
  lineTotal: z.number().nonnegative(),
  gstAmount: z.number().nonnegative(),
});

const PaymentSchema = z.object({
  method: z.enum(["cash", "upi", "card", "loyalty"]),
  amount: z.number().nonnegative(),
  reference: z.string().optional(),
});

const SalePayloadSchema = z.object({
  clientSaleId: z.string().min(4).max(120),
  tenantId: z.string().optional(),
  invoiceNumber: z.string().min(3).max(60),
  counterId: z.string().default("COUNTER-1"),
  customerPhone: z.string().max(25).optional().nullable(),
  customerName: z.string().max(120).optional().nullable(),
  items: z.array(SaleItemSchema).min(1),
  subtotal: z.number().nonnegative(),
  discountTotal: z.number().nonnegative().default(0),
  taxableTotal: z.number().nonnegative(),
  cgstTotal: z.number().nonnegative(),
  sgstTotal: z.number().nonnegative(),
  roundOff: z.number().default(0),
  grandTotal: z.number().nonnegative(),
  payments: z.array(PaymentSchema).min(1),
  loyaltyEarned: z.number().int().min(0).default(0),
  loyaltyRedeemed: z.number().int().min(0).default(0),
  syncedFromOffline: z.boolean().default(true),
  createdAt: z.string().optional(),
});

const SyncBatchSchema = z.object({
  sales: z.array(SalePayloadSchema).min(1).max(100),
});

export async function POST(req: Request) {
  const session = await getSession();
  const access = await evaluatePosAccess(session);
  if (!access.allowed || !session) {
    return NextResponse.json(
      { error: access.message },
      { status: access.reason === "UNAUTHENTICATED" ? 401 : 403 }
    );
  }

  const parsed = SyncBatchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid POS sync payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const results: Array<{
    clientSaleId: string;
    status: "synced" | "duplicate_ignored" | "error";
    serverSaleId?: string;
    message?: string;
  }> = [];

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    for (const sale of parsed.data.sales) {
      const tenantId =
        access.isAdmin && sale.tenantId ? sale.tenantId : access.tenantId!;

      try {
        const outcome = await prisma.$transaction(async (tx) => {
          const existing = await tx.posSale.findUnique({
            where: { clientSaleId_tenantId: { clientSaleId: sale.clientSaleId, tenantId } },
            select: { id: true },
          });
          if (existing) {
            return {
              clientSaleId: sale.clientSaleId,
              status: "duplicate_ignored" as const,
              serverSaleId: existing.id,
              message: "Idempotent key already synced — duplicate prevented.",
            };
          }

          const id = randomId("sale");
          const parsedDate = sale.createdAt ? new Date(sale.createdAt) : new Date();
          const createdDate = !Number.isNaN(parsedDate.getTime()) ? parsedDate : new Date();

          await tx.posSale.create({
            data: {
              id,
              tenantId,
              clientSaleId: sale.clientSaleId,
              invoiceNumber: sanitizeText(sale.invoiceNumber, 60),
              counterId: sanitizeText(sale.counterId, 40),
              cashierId: session.userId,
              customerPhone: sale.customerPhone ? sanitizeText(sale.customerPhone, 25) : null,
              customerName: sale.customerName ? sanitizeText(sale.customerName, 120) : null,
              items: sale.items,
              subtotal: sale.subtotal,
              discountTotal: sale.discountTotal,
              taxableTotal: sale.taxableTotal,
              cgstTotal: sale.cgstTotal,
              sgstTotal: sale.sgstTotal,
              roundOff: sale.roundOff,
              grandTotal: sale.grandTotal,
              payments: sale.payments,
              loyaltyEarned: sale.loyaltyEarned,
              loyaltyRedeemed: sale.loyaltyRedeemed,
              status: "completed",
              syncedFromOffline: sale.syncedFromOffline,
              createdAt: createdDate,
            },
          });

          for (const item of sale.items) {
            const prod = await tx.posProduct.findFirst({
              where: { id: item.productId, tenantId },
              select: { id: true, stockQty: true },
            });
            if (prod) {
              await tx.posProduct.update({
                where: { id: prod.id },
                data: { stockQty: Math.max(0, Number((prod.stockQty - item.qty).toFixed(3))) },
              });
            }
          }

          if (sale.customerPhone && sale.customerPhone.replace(/\D/g, "").length >= 10) {
            const cleanPhone = sale.customerPhone.replace(/\D/g, "").slice(-10);
            const cust = await tx.posCustomer.findUnique({
              where: { tenantId_phone: { tenantId, phone: cleanPhone } },
            });
            if (cust) {
              const newPts = Math.max(
                0,
                cust.loyaltyPoints + sale.loyaltyEarned - sale.loyaltyRedeemed
              );
              await tx.posCustomer.update({
                where: { id: cust.id },
                data: {
                  loyaltyPoints: newPts,
                  totalSpent: Number((cust.totalSpent + sale.grandTotal).toFixed(2)),
                  visitCount: cust.visitCount + 1,
                  lastVisitAt: createdDate,
                  name: sale.customerName ? sanitizeText(sale.customerName, 120) : cust.name,
                },
              });
            } else {
              await tx.posCustomer.create({
                data: {
                  id: randomId("cust"),
                  tenantId,
                  phone: cleanPhone,
                  name: sanitizeText(sale.customerName || "Walk-in Customer", 120),
                  loyaltyPoints: Math.max(0, sale.loyaltyEarned - sale.loyaltyRedeemed),
                  totalSpent: sale.grandTotal,
                  visitCount: 1,
                  lastVisitAt: createdDate,
                },
              });
            }
          }

          return { clientSaleId: sale.clientSaleId, status: "synced" as const, serverSaleId: id };
        });

        results.push(outcome);
      } catch (err) {
        results.push({
          clientSaleId: sale.clientSaleId,
          status: "error",
          message: err instanceof Error ? err.message : "Sync failed",
        });
      }
    }
  } else {
    const db = getSqliteDb();
    for (const sale of parsed.data.sales) {
      const tenantId =
        access.isAdmin && sale.tenantId ? sale.tenantId : access.tenantId!;

      try {
        const existing = db
          .prepare("SELECT id FROM pos_sales WHERE client_sale_id = ? AND tenant_id = ?")
          .get(sale.clientSaleId, tenantId);

        if (existing) {
          results.push({
            clientSaleId: sale.clientSaleId,
            status: "duplicate_ignored",
            serverSaleId: String(existing.id),
            message: "Idempotent key already synced — duplicate prevented.",
          });
          continue;
        }

        const id = randomId("sale");
        const createdAt = sale.createdAt || new Date().toISOString();

        db.prepare(`
          INSERT INTO pos_sales (
            id, tenant_id, client_sale_id, invoice_number, counter_id, cashier_id,
            customer_phone, customer_name, items, subtotal, discount_total,
            taxable_total, cgst_total, sgst_total, round_off, grand_total,
            payments, loyalty_earned, loyalty_redeemed, status, synced_from_offline, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed', ?, ?)
        `).run(
          id,
          tenantId,
          sale.clientSaleId,
          sanitizeText(sale.invoiceNumber, 60),
          sanitizeText(sale.counterId, 40),
          session.userId,
          sale.customerPhone ? sanitizeText(sale.customerPhone, 25) : null,
          sale.customerName ? sanitizeText(sale.customerName, 120) : null,
          JSON.stringify(sale.items),
          sale.subtotal,
          sale.discountTotal,
          sale.taxableTotal,
          sale.cgstTotal,
          sale.sgstTotal,
          sale.roundOff,
          sale.grandTotal,
          JSON.stringify(sale.payments),
          sale.loyaltyEarned,
          sale.loyaltyRedeemed,
          sale.syncedFromOffline ? 1 : 0,
          createdAt
        );

        const decStock = db.prepare(`
          UPDATE pos_products
          SET stock_qty = MAX(0, ROUND(stock_qty - ?, 3)), updated_at = ?
          WHERE id = ? AND tenant_id = ?
        `);
        for (const item of sale.items) {
          decStock.run(item.qty, new Date().toISOString(), item.productId, tenantId);
        }

        if (sale.customerPhone && sale.customerPhone.replace(/\D/g, "").length >= 10) {
          const cleanPhone = sale.customerPhone.replace(/\D/g, "").slice(-10);
          const cust = db
            .prepare("SELECT * FROM pos_customers WHERE tenant_id = ? AND phone = ?")
            .get(tenantId, cleanPhone);
          if (cust) {
            const newPts = Math.max(
              0,
              Number(cust.loyalty_points) + sale.loyaltyEarned - sale.loyaltyRedeemed
            );
            db.prepare(`
              UPDATE pos_customers
              SET loyalty_points = ?, total_spent = total_spent + ?, visit_count = visit_count + 1, last_visit_at = ?, name = COALESCE(NULLIF(?, ''), name)
              WHERE id = ?
            `).run(newPts, sale.grandTotal, createdAt, sale.customerName || "", String(cust.id));
          } else {
            db.prepare(`
              INSERT INTO pos_customers (id, tenant_id, phone, name, email, loyalty_points, total_spent, visit_count, last_visit_at, created_at)
              VALUES (?, ?, ?, ?, NULL, ?, ?, 1, ?, ?)
            `).run(
              randomId("cust"),
              tenantId,
              cleanPhone,
              sanitizeText(sale.customerName || "Walk-in Customer", 120),
              Math.max(0, sale.loyaltyEarned - sale.loyaltyRedeemed),
              sale.grandTotal,
              createdAt,
              createdAt
            );
          }
        }

        results.push({ clientSaleId: sale.clientSaleId, status: "synced", serverSaleId: id });
      } catch (err) {
        results.push({
          clientSaleId: sale.clientSaleId,
          status: "error",
          message: err instanceof Error ? err.message : "Sync failed",
        });
      }
    }
  }

  await logAudit({
    actorId: session.userId,
    actorEmail: session.email,
    action: "POS_OUTBOX_SYNC",
    targetType: "pos_sales",
    details: { count: results.length, synced: results.filter((r) => r.status === "synced").length },
  });

  return NextResponse.json({ ok: true, results });
}
