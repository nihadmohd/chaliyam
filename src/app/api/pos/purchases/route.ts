import { NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";
import { evaluatePosAccess } from "@/lib/pos/access";
import { getSession, randomId, sanitizeText } from "@/lib/security";

const PurchaseSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("add_supplier"),
    tenantId: z.string().optional(),
    name: z.string().min(2).max(120),
    gstin: z.string().max(20).optional(),
    phone: z.string().min(8).max(25),
    email: z.string().max(120).optional(),
    address: z.string().max(240).optional(),
  }),
  z.object({
    action: z.literal("add_purchase"),
    tenantId: z.string().optional(),
    supplierId: z.string(),
    invoiceNumber: z.string().min(2).max(60),
    invoiceDate: z.string(),
    taxableAmount: z.number().positive(),
    gstRate: z.number().min(0).max(28),
    isInterstate: z.boolean().default(false),
    paidAmount: z.number().nonnegative().default(0),
    itemSummary: z.string().min(2).max(200),
  }),
  z.object({
    action: z.literal("record_payment"),
    tenantId: z.string().optional(),
    supplierId: z.string(),
    amount: z.number().positive(),
    reference: z.string().max(80).optional(),
    note: z.string().max(200).optional(),
  }),
]);

export async function POST(req: Request) {
  const session = await getSession();
  const access = await evaluatePosAccess(session);
  if (!access.allowed) {
    return NextResponse.json(
      { error: access.message },
      { status: access.reason === "UNAUTHENTICATED" ? 401 : 403 }
    );
  }
  const parsed = PurchaseSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid purchase/ledger payload." }, { status: 400 });
  }
  const tenantId =
    access.isAdmin && parsed.data.tenantId ? parsed.data.tenantId : access.tenantId!;
  const now = new Date().toISOString();

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();

    if (parsed.data.action === "add_supplier") {
      const id = randomId("sup");
      await prisma.posSupplier.create({
        data: {
          id,
          tenantId,
          name: sanitizeText(parsed.data.name, 120),
          gstin: parsed.data.gstin ? sanitizeText(parsed.data.gstin, 20) : null,
          phone: sanitizeText(parsed.data.phone, 25),
          email: parsed.data.email || null,
          address: parsed.data.address ? sanitizeText(parsed.data.address, 240) : null,
          balanceDue: 0,
        },
      });
      return NextResponse.json({ ok: true, id }, { status: 201 });
    }

    if (parsed.data.action === "add_purchase") {
      const d = parsed.data;
      const gstTotal = Number(((d.taxableAmount * d.gstRate) / 100).toFixed(2));
      const cgst = d.isInterstate ? 0 : Number((gstTotal / 2).toFixed(2));
      const sgst = d.isInterstate ? 0 : Number((gstTotal / 2).toFixed(2));
      const igst = d.isInterstate ? gstTotal : 0;
      const total = Number((d.taxableAmount + gstTotal).toFixed(2));
      const paid = Math.min(total, d.paidAmount);
      const due = Number((total - paid).toFixed(2));
      const status = paid >= total ? "paid" : paid > 0 ? "partial" : "unpaid";
      const id = randomId("pur");
      const parsedInvDate = new Date(d.invoiceDate);
      const invoiceDate = !Number.isNaN(parsedInvDate.getTime()) ? parsedInvDate : new Date();

      await prisma.$transaction(async (tx) => {
        await tx.posPurchase.create({
          data: {
            id,
            tenantId,
            supplierId: d.supplierId,
            invoiceNumber: sanitizeText(d.invoiceNumber, 60),
            invoiceDate,
            taxableAmount: d.taxableAmount,
            cgstAmount: cgst,
            sgstAmount: sgst,
            igstAmount: igst,
            totalAmount: total,
            paidAmount: paid,
            items: [
              {
                name: sanitizeText(d.itemSummary, 200),
                qty: 1,
                rate: d.taxableAmount,
                gstRate: d.gstRate,
              },
            ],
            status,
          },
        });

        await tx.posLedgerEntry.create({
          data: {
            id: randomId("led"),
            tenantId,
            supplierId: d.supplierId,
            type: "purchase",
            amount: total,
            reference: d.invoiceNumber,
            note: `ITC GST ₹${gstTotal}`,
          },
        });

        if (paid > 0) {
          await tx.posLedgerEntry.create({
            data: {
              id: randomId("led"),
              tenantId,
              supplierId: d.supplierId,
              type: "payment",
              amount: -paid,
              reference: d.invoiceNumber,
              note: "Initial payment at purchase entry",
            },
          });
        }

        const sup = await tx.posSupplier.findFirst({
          where: { id: d.supplierId, tenantId },
          select: { id: true, balanceDue: true },
        });
        if (sup) {
          await tx.posSupplier.update({
            where: { id: sup.id },
            data: { balanceDue: Number((sup.balanceDue + due).toFixed(2)) },
          });
        }
      });

      return NextResponse.json({ ok: true, id, total, cgst, sgst, igst, status }, { status: 201 });
    }

    const d = parsed.data;
    await prisma.$transaction(async (tx) => {
      await tx.posLedgerEntry.create({
        data: {
          id: randomId("led"),
          tenantId,
          supplierId: d.supplierId,
          type: "payment",
          amount: -d.amount,
          reference: d.reference || "PAYMENT",
          note: d.note || "Supplier payment settled",
        },
      });
      const sup = await tx.posSupplier.findFirst({
        where: { id: d.supplierId, tenantId },
        select: { id: true, balanceDue: true },
      });
      if (sup) {
        await tx.posSupplier.update({
          where: { id: sup.id },
          data: { balanceDue: Math.max(0, Number((sup.balanceDue - d.amount).toFixed(2))) },
        });
      }
    });

    return NextResponse.json({ ok: true });
  }

  const db = getSqliteDb();

  if (parsed.data.action === "add_supplier") {
    const id = randomId("sup");
    db.prepare(`
      INSERT INTO pos_suppliers (id, tenant_id, name, gstin, phone, email, address, balance_due, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `).run(
      id,
      tenantId,
      sanitizeText(parsed.data.name, 120),
      parsed.data.gstin ? sanitizeText(parsed.data.gstin, 20) : null,
      sanitizeText(parsed.data.phone, 25),
      parsed.data.email || null,
      parsed.data.address ? sanitizeText(parsed.data.address, 240) : null,
      now,
      now
    );
    return NextResponse.json({ ok: true, id }, { status: 201 });
  }

  if (parsed.data.action === "add_purchase") {
    const gstTotal = Number(((parsed.data.taxableAmount * parsed.data.gstRate) / 100).toFixed(2));
    const cgst = parsed.data.isInterstate ? 0 : Number((gstTotal / 2).toFixed(2));
    const sgst = parsed.data.isInterstate ? 0 : Number((gstTotal / 2).toFixed(2));
    const igst = parsed.data.isInterstate ? gstTotal : 0;
    const total = Number((parsed.data.taxableAmount + gstTotal).toFixed(2));
    const paid = Math.min(total, parsed.data.paidAmount);
    const due = Number((total - paid).toFixed(2));
    const status = paid >= total ? "paid" : paid > 0 ? "partial" : "unpaid";
    const id = randomId("pur");

    db.prepare(`
      INSERT INTO pos_purchases (id, tenant_id, supplier_id, invoice_number, invoice_date, taxable_amount, cgst_amount, sgst_amount, igst_amount, total_amount, paid_amount, items, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      tenantId,
      parsed.data.supplierId,
      sanitizeText(parsed.data.invoiceNumber, 60),
      parsed.data.invoiceDate,
      parsed.data.taxableAmount,
      cgst,
      sgst,
      igst,
      total,
      paid,
      JSON.stringify([{ name: sanitizeText(parsed.data.itemSummary, 200), qty: 1, rate: parsed.data.taxableAmount, gstRate: parsed.data.gstRate }]),
      status,
      now
    );

    db.prepare(`
      INSERT INTO pos_ledger_entries (id, tenant_id, supplier_id, type, amount, reference, note, created_at)
      VALUES (?, ?, ?, 'purchase', ?, ?, ?, ?)
    `).run(randomId("led"), tenantId, parsed.data.supplierId, total, parsed.data.invoiceNumber, `ITC GST ₹${gstTotal}`, now);

    if (paid > 0) {
      db.prepare(`
        INSERT INTO pos_ledger_entries (id, tenant_id, supplier_id, type, amount, reference, note, created_at)
        VALUES (?, ?, ?, 'payment', ?, ?, 'Initial payment at purchase entry', ?)
      `).run(randomId("led"), tenantId, parsed.data.supplierId, -paid, parsed.data.invoiceNumber, now);
    }

    db.prepare("UPDATE pos_suppliers SET balance_due = ROUND(balance_due + ?, 2), updated_at = ? WHERE id = ? AND tenant_id = ?")
      .run(due, now, parsed.data.supplierId, tenantId);

    return NextResponse.json({ ok: true, id, total, cgst, sgst, igst, status }, { status: 201 });
  }

  // Record supplier payment
  db.prepare(`
    INSERT INTO pos_ledger_entries (id, tenant_id, supplier_id, type, amount, reference, note, created_at)
    VALUES (?, ?, ?, 'payment', ?, ?, ?, ?)
  `).run(
    randomId("led"),
    tenantId,
    parsed.data.supplierId,
    -parsed.data.amount,
    parsed.data.reference || "PAYMENT",
    parsed.data.note || "Supplier payment settled",
    now
  );
  db.prepare("UPDATE pos_suppliers SET balance_due = MAX(0, ROUND(balance_due - ?, 2)), updated_at = ? WHERE id = ? AND tenant_id = ?")
    .run(parsed.data.amount, now, parsed.data.supplierId, tenantId);

  return NextResponse.json({ ok: true });
}
