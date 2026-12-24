import { NextResponse } from "next/server";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";
import { mapPosSaleRow } from "@/lib/db/helpers";
import { evaluatePosAccess } from "@/lib/pos/access";
import { getSession } from "@/lib/security";

export async function GET(req: Request) {
  const session = await getSession();
  const access = await evaluatePosAccess(session);
  if (!access.allowed) {
    return NextResponse.json(
      { error: access.message, reason: access.reason },
      { status: access.reason === "UNAUTHENTICATED" ? 401 : 403 }
    );
  }
  const { searchParams } = new URL(req.url);
  const tenantId =
    access.isAdmin && searchParams.get("tenantId")
      ? String(searchParams.get("tenantId"))
      : access.tenantId!;

  let sales: ReturnType<typeof mapPosSaleRow>[];
  let inputCgst = 0;
  let inputSgst = 0;
  let inputIgst = 0;
  let totalPurchases = 0;

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const [salesRaw, purchasesRaw] = await Promise.all([
      prisma.posSale.findMany({
        where: { tenantId, status: "completed" },
        orderBy: { createdAt: "desc" },
      }),
      prisma.posPurchase.findMany({
        where: { tenantId },
        select: { cgstAmount: true, sgstAmount: true, igstAmount: true, totalAmount: true },
      }),
    ]);
    sales = salesRaw.map(mapPosSaleRow);
    for (const p of purchasesRaw) {
      inputCgst += p.cgstAmount;
      inputSgst += p.sgstAmount;
      inputIgst += p.igstAmount;
      totalPurchases += p.totalAmount;
    }
  } else {
    const db = getSqliteDb();
    sales = db
      .prepare("SELECT * FROM pos_sales WHERE tenant_id = ? AND status = 'completed' ORDER BY created_at DESC")
      .all(tenantId)
      .map(mapPosSaleRow);

    const purchases = db
      .prepare("SELECT * FROM pos_purchases WHERE tenant_id = ?")
      .all(tenantId);
    for (const p of purchases) {
      inputCgst += Number(p.cgst_amount);
      inputSgst += Number(p.sgst_amount);
      inputIgst += Number(p.igst_amount);
      totalPurchases += Number(p.total_amount);
    }
  }

  // GSTR-1 Rate-wise & HSN Summary
  const gstr1Rates = new Map<number, { rate: number; taxable: number; cgst: number; sgst: number; total: number }>();
  const itemWise = new Map<string, { name: string; qty: number; revenue: number; cost: number; profit: number }>();
  const counterWise = new Map<string, { counterId: string; bills: number; total: number }>();
  const dailySales = new Map<string, { date: string; bills: number; revenue: number; gst: number }>();

  let totalRevenue = 0;
  let totalCost = 0;
  let outputCgst = 0;
  let outputSgst = 0;

  for (const s of sales) {
    totalRevenue += s.grandTotal;
    outputCgst += s.cgstTotal;
    outputSgst += s.sgstTotal;

    const c = counterWise.get(s.counterId) || { counterId: s.counterId, bills: 0, total: 0 };
    c.bills += 1;
    c.total = Number((c.total + s.grandTotal).toFixed(2));
    counterWise.set(s.counterId, c);

    const day = s.createdAt.slice(0, 10);
    const d = dailySales.get(day) || { date: day, bills: 0, revenue: 0, gst: 0 };
    d.bills += 1;
    d.revenue = Number((d.revenue + s.grandTotal).toFixed(2));
    d.gst = Number((d.gst + s.cgstTotal + s.sgstTotal).toFixed(2));
    dailySales.set(day, d);

    for (const it of s.items) {
      const rateBucket = gstr1Rates.get(it.gstRate) || {
        rate: it.gstRate,
        taxable: 0,
        cgst: 0,
        sgst: 0,
        total: 0,
      };
      const taxable = it.lineTotal / (1 + it.gstRate / 100);
      const gst = it.lineTotal - taxable;
      rateBucket.taxable = Number((rateBucket.taxable + taxable).toFixed(2));
      rateBucket.cgst = Number((rateBucket.cgst + gst / 2).toFixed(2));
      rateBucket.sgst = Number((rateBucket.sgst + gst / 2).toFixed(2));
      rateBucket.total = Number((rateBucket.total + it.lineTotal).toFixed(2));
      gstr1Rates.set(it.gstRate, rateBucket);

      const estCost = (it.cost ?? it.rate * 0.78) * it.qty;
      totalCost += estCost;
      const iw = itemWise.get(it.name) || { name: it.name, qty: 0, revenue: 0, cost: 0, profit: 0 };
      iw.qty = Number((iw.qty + it.qty).toFixed(2));
      iw.revenue = Number((iw.revenue + it.lineTotal).toFixed(2));
      iw.cost = Number((iw.cost + estCost).toFixed(2));
      iw.profit = Number((iw.revenue - iw.cost).toFixed(2));
      itemWise.set(it.name, iw);
    }
  }

  const netGstPayable = Number(
    (outputCgst + outputSgst - (inputCgst + inputSgst + inputIgst)).toFixed(2)
  );

  return NextResponse.json({
    tenantId,
    summary: {
      totalBills: sales.length,
      totalRevenue: Number(totalRevenue.toFixed(2)),
      totalCost: Number(totalCost.toFixed(2)),
      grossProfit: Number((totalRevenue - totalCost).toFixed(2)),
      marginPercent:
        totalRevenue > 0 ? Number((((totalRevenue - totalCost) / totalRevenue) * 100).toFixed(1)) : 0,
      totalPurchases: Number(totalPurchases.toFixed(2)),
    },
    gstr1: Array.from(gstr1Rates.values()).sort((a, b) => a.rate - b.rate),
    gstr3b: {
      outputCgst: Number(outputCgst.toFixed(2)),
      outputSgst: Number(outputSgst.toFixed(2)),
      outputTotal: Number((outputCgst + outputSgst).toFixed(2)),
      inputItcCgst: Number(inputCgst.toFixed(2)),
      inputItcSgst: Number(inputSgst.toFixed(2)),
      inputItcIgst: Number(inputIgst.toFixed(2)),
      inputItcTotal: Number((inputCgst + inputSgst + inputIgst).toFixed(2)),
      netPayableOrCredit: netGstPayable,
    },
    dailySales: Array.from(dailySales.values()).sort((a, b) => a.date.localeCompare(b.date)),
    itemWise: Array.from(itemWise.values()).sort((a, b) => b.revenue - a.revenue),
    counterWise: Array.from(counterWise.values()),
  });
}
