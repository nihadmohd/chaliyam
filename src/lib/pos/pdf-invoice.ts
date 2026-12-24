import { jsPDF } from "jspdf";
import type { OfflineSaleRecord } from "./indexeddb";

export function downloadPosPdfInvoice(
  sale: OfflineSaleRecord,
  tenant: { name: string; gstin?: string | null; address?: string | null; phone?: string | null }
) {
  const doc = new jsPDF({ unit: "mm", format: "a5" });
  let y = 14;

  // Draw compact Chaliyam coastal emblem badge in the invoice header
  doc.setFillColor(14, 90, 104);
  doc.roundedRect(12, 9.5, 8, 8, 1.8, 1.8, "F");
  doc.setFillColor(255, 255, 255);
  doc.circle(15.7, 13.3, 2.1, "F");
  doc.setFillColor(14, 90, 104);
  doc.circle(15.8, 13.3, 1.15, "F");
  doc.rect(16.1, 12.2, 2.2, 2.2, "F");
  doc.setFillColor(201, 91, 43);
  doc.circle(17.6, 12.1, 0.85, "F");
  doc.setDrawColor(127, 209, 200);
  doc.setLineWidth(0.45);
  doc.line(13.4, 16.1, 18.6, 16.1);

  doc.setTextColor(17, 35, 41);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(tenant.name || "Chaliyam Store", 22.5, y);
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  if (tenant.address) {
    doc.text(tenant.address, 22.5, y);
    y += 4;
  }
  doc.text(
    `GSTIN: ${tenant.gstin || "32AABCB1234F1Z5"}   |   Ph: ${tenant.phone || "+91 495 247 0100"}`,
    22.5,
    y
  );
  y += 6;

  doc.setDrawColor(14, 90, 104);
  doc.setLineWidth(0.2);
  doc.line(12, y, 136, y);
  y += 5;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text(`TAX INVOICE: ${sale.invoiceNumber}`, 12, y);
  doc.setFont("helvetica", "normal");
  doc.text(`Date: ${new Date(sale.createdAt).toLocaleString("en-IN")}`, 82, y);
  y += 4.5;
  doc.text(`Counter: ${sale.counterId}`, 12, y);
  doc.text(`Customer: ${sale.customerName || "Walk-in"} ${sale.customerPhone ? `(${sale.customerPhone})` : ""}`, 52, y);
  y += 4.5;
  doc.setFontSize(7.5);
  doc.text(`Idempotency Key: ${sale.clientSaleId}`, 12, y);
  y += 5;

  doc.line(12, y, 136, y);
  y += 4.5;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("Item", 12, y);
  doc.text("HSN", 64, y);
  doc.text("Qty", 80, y);
  doc.text("Rate", 96, y);
  doc.text("GST", 110, y);
  doc.text("Amount", 124, y);
  y += 2.5;
  doc.line(12, y, 136, y);
  y += 4.5;

  doc.setFont("helvetica", "normal");
  for (const it of sale.items) {
    doc.text(it.name.slice(0, 26), 12, y);
    doc.text(it.hsnCode, 64, y);
    doc.text(`${it.qty} ${it.unit}`, 80, y);
    doc.text(`${it.rate.toFixed(0)}`, 96, y);
    doc.text(`${it.gstRate}%`, 110, y);
    doc.text(`${it.lineTotal.toFixed(2)}`, 122, y);
    y += 4.8;
    if (y > 175) {
      doc.addPage();
      y = 14;
    }
  }

  doc.line(12, y, 136, y);
  y += 5;
  doc.setFontSize(8.5);
  doc.text(`Subtotal: Rs. ${sale.subtotal.toFixed(2)}`, 86, y); y += 4.5;
  if (sale.discountTotal > 0) {
    doc.text(`Offer Discount: -Rs. ${sale.discountTotal.toFixed(2)}`, 86, y); y += 4.5;
  }
  doc.text(`Taxable Value: Rs. ${sale.taxableTotal.toFixed(2)}`, 86, y); y += 4.5;
  doc.text(`CGST: Rs. ${sale.cgstTotal.toFixed(2)}  |  SGST: Rs. ${sale.sgstTotal.toFixed(2)}`, 72, y); y += 5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(`GRAND TOTAL: Rs. ${sale.grandTotal.toFixed(2)}`, 74, y); y += 6;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  const payText = sale.payments.map((p) => `${p.method.toUpperCase()}: Rs.${p.amount}`).join(" | ");
  doc.text(`Payments: ${payText}`, 12, y); y += 4.5;
  if (sale.loyaltyEarned > 0 || sale.loyaltyRedeemed > 0) {
    doc.text(`Loyalty Earned: +${sale.loyaltyEarned} pts  |  Redeemed: -${sale.loyaltyRedeemed} pts`, 12, y); y += 4.5;
  }
  y += 4;
  doc.setFontSize(7.5);
  doc.text("Thank you for shopping in Chaliyam! Powered by chaliyam.vercel.app Offline-First POS", 12, y);

  doc.save(`${sale.invoiceNumber.replace(/[^a-zA-Z0-9-]/g, "_")}.pdf`);
}

export function buildPosShareMessage(sale: OfflineSaleRecord, storeName: string): string {
  const lines = [
    `*${storeName} — GST Invoice*`,
    `Invoice: ${sale.invoiceNumber}`,
    `Date: ${new Date(sale.createdAt).toLocaleDateString("en-IN")}`,
    `Items: ${sale.items.length}`,
    ...sale.items.slice(0, 5).map((it) => `• ${it.name} (${it.qty} ${it.unit}) — ₹${it.lineTotal.toFixed(2)}`),
    sale.discountTotal > 0 ? `Offer Discount: -₹${sale.discountTotal.toFixed(2)}` : "",
    `CGST+SGST: ₹${(sale.cgstTotal + sale.sgstTotal).toFixed(2)}`,
    `*Grand Total: ₹${sale.grandTotal.toFixed(2)}*`,
    sale.loyaltyEarned > 0 ? `Loyalty Points Earned: +${sale.loyaltyEarned}` : "",
    `Thank you! — chaliyam.vercel.app`,
  ].filter(Boolean);
  return lines.join("\n");
}
