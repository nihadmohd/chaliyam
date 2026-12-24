"use client";

import React, { useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  AlertTriangle,
  Printer,
  Plus,
  RefreshCw,
  Download,
  CheckCircle2,
  Package,
  Truck,
  Tag,
  CloudOff,
} from "lucide-react";
import { BarcodeSvg } from "./BarcodeSvg";
import { cn, daysUntil, formatInr, formatShortDate } from "@/lib/utils";
import type { OfflineSaleRecord } from "@/lib/pos/indexeddb";

export interface PosProductDTO {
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
}

export interface PosBatchDTO {
  id: string;
  productId: string;
  batchNumber: string;
  expiryDate: string | null;
  qty: number;
  purchaseRate: number;
  sellingRate: number;
}

export interface PosSupplierDTO {
  id: string;
  name: string;
  gstin: string | null;
  phone: string;
  balanceDue: number;
}

export interface PosPurchaseDTO {
  id: string;
  supplierId: string;
  invoiceNumber: string;
  invoiceDate: string;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalAmount: number;
  paidAmount: number;
  status: string;
}

export interface PosLedgerDTO {
  id: string;
  supplierId: string;
  type: string;
  amount: number;
  reference: string | null;
  note: string | null;
  createdAt: string;
}

export interface PosOfferDTO {
  id: string;
  name: string;
  type: string;
  value: number;
  minCartValue: number;
  targetCategory: string | null;
  targetProductId: string | null;
  isActive: boolean;
}

export interface PosCustomerDTO {
  id: string;
  phone: string;
  name: string;
  loyaltyPoints: number;
  totalSpent: number;
  visitCount: number;
}

export interface PosReportsDTO {
  summary: {
    totalBills: number;
    totalRevenue: number;
    totalCost: number;
    grossProfit: number;
    marginPercent: number;
    totalPurchases: number;
  };
  gstr1: Array<{ rate: number; taxable: number; cgst: number; sgst: number; total: number }>;
  gstr3b: {
    outputCgst: number;
    outputSgst: number;
    outputTotal: number;
    inputItcCgst: number;
    inputItcSgst: number;
    inputItcIgst: number;
    inputItcTotal: number;
    netPayableOrCredit: number;
  };
  dailySales: Array<{ date: string; bills: number; revenue: number; gst: number }>;
  itemWise: Array<{ name: string; qty: number; revenue: number; cost: number; profit: number }>;
  counterWise: Array<{ counterId: string; bills: number; total: number }>;
}

export function InventoryTab({
  products,
  batches,
  authenticated,
  onReload,
}: {
  products: PosProductDTO[];
  batches: PosBatchDTO[];
  authenticated: boolean;
  onReload: () => void;
}) {
  const [barcodePick, setBarcodePick] = useState<PosProductDTO | null>(products[0] || null);
  const [showAdd, setShowAdd] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    sku: "",
    barcode: "",
    name: "",
    category: "Groceries",
    hsnCode: "2106",
    unit: "pcs",
    isLooseItem: false,
    gstRate: 5,
    mrp: 100,
    sellingPrice: 95,
    purchasePrice: 75,
    reorderLevel: 10,
    stockQty: 25,
    batchNumber: "",
    expiryDate: "",
  });

  const prodName = (id: string) => products.find((p) => p.id === id)?.name || id;
  const lowStock = products.filter((p) => p.stockQty <= p.reorderLevel);
  const alertBatches = batches.filter((b) => {
    const d = daysUntil(b.expiryDate);
    return d !== null && d <= 20;
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    const res = await fetch("/api/pos/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        gstRate: Number(form.gstRate),
        mrp: Number(form.mrp),
        sellingPrice: Number(form.sellingPrice),
        purchasePrice: Number(form.purchasePrice),
        reorderLevel: Number(form.reorderLevel),
        stockQty: Number(form.stockQty),
      }),
    });
    const data = await res.json();
    if (!res.ok) setStatusMsg(data.error || "Sign in with POS Staff role to save SKUs.");
    else {
      setStatusMsg("Product & batch saved!");
      setShowAdd(false);
      onReload();
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-amber-900">
            <AlertTriangle className="h-4 w-4" />
            Reorder Level Alerts ({lowStock.length})
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {lowStock.length === 0 ? (
              <span className="text-xs text-amber-800">All SKUs healthy.</span>
            ) : (
              lowStock.map((p) => (
                <span key={p.id} className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-amber-900 ring-1 ring-amber-300">
                  {p.name}: {p.stockQty} {p.unit} (min {p.reorderLevel})
                </span>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-rose-900">
            <AlertTriangle className="h-4 w-4" />
            Batch Expiry Alerts ({alertBatches.length})
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {alertBatches.map((b) => {
              const d = daysUntil(b.expiryDate) ?? 0;
              return (
                <span key={b.id} className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-rose-900 ring-1 ring-rose-300">
                  {prodName(b.productId)} [{b.batchNumber}] — {d < 0 ? `EXPIRED (${Math.abs(d)}d ago)` : `${d}d left`}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl bg-[#EBF2F3] px-4 py-2 text-xs font-semibold text-[#083A44]">
          {statusMsg}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-bold text-[#112329]">
          <Package className="h-4.5 w-4.5 text-[#0E5A68]" />
          SKU Catalog &amp; Batch Stock ({products.length})
        </h3>
        <button
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E5A68] px-3.5 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-3.5 w-3.5" />
          Add SKU / Batch
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleSave} className="grid grid-cols-2 gap-3 rounded-2xl border border-[#DFDBD2] bg-white p-4 sm:grid-cols-4">
          {!authenticated && (
            <p className="col-span-full text-xs font-semibold text-amber-800">
              Note: Saving to cloud DB requires signing in as POS Manager / Cashier / Admin.
            </p>
          )}
          <input required placeholder="SKU *" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="rounded-lg border border-[#DFDBD2] px-2.5 py-1.5 text-xs" />
          <input required placeholder="Barcode *" value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} className="rounded-lg border border-[#DFDBD2] px-2.5 py-1.5 text-xs" />
          <input required placeholder="Product Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="col-span-2 rounded-lg border border-[#DFDBD2] px-2.5 py-1.5 text-xs" />
          <input placeholder="HSN" value={form.hsnCode} onChange={(e) => setForm({ ...form, hsnCode: e.target.value })} className="rounded-lg border border-[#DFDBD2] px-2.5 py-1.5 text-xs" />
          <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="rounded-lg border border-[#DFDBD2] px-2.5 py-1.5 text-xs">
            <option value="pcs">pcs</option><option value="kg">kg (weighable)</option><option value="g">g</option><option value="l">l</option><option value="box">box</option>
          </select>
          <input type="number" placeholder="GST %" value={form.gstRate} onChange={(e) => setForm({ ...form, gstRate: Number(e.target.value) })} className="rounded-lg border border-[#DFDBD2] px-2.5 py-1.5 text-xs" />
          <input type="number" placeholder="Selling ₹" value={form.sellingPrice} onChange={(e) => setForm({ ...form, sellingPrice: Number(e.target.value) })} className="rounded-lg border border-[#DFDBD2] px-2.5 py-1.5 text-xs" />
          <input type="number" placeholder="Cost ₹" value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: Number(e.target.value) })} className="rounded-lg border border-[#DFDBD2] px-2.5 py-1.5 text-xs" />
          <input type="number" placeholder="Stock Qty" value={form.stockQty} onChange={(e) => setForm({ ...form, stockQty: Number(e.target.value) })} className="rounded-lg border border-[#DFDBD2] px-2.5 py-1.5 text-xs" />
          <input placeholder="Batch #" value={form.batchNumber} onChange={(e) => setForm({ ...form, batchNumber: e.target.value })} className="rounded-lg border border-[#DFDBD2] px-2.5 py-1.5 text-xs" />
          <input type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} className="rounded-lg border border-[#DFDBD2] px-2.5 py-1.5 text-xs" />
          <button type="submit" className="col-span-full rounded-xl bg-[#0E5A68] py-2 text-xs font-semibold text-white">
            Save SKU to Inventory
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="overflow-x-auto rounded-2xl border border-[#DFDBD2] bg-white lg:col-span-2">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F7F5F0] text-[11px] uppercase text-[#4E626A]">
              <tr>
                <th className="px-3 py-2.5">SKU / Item</th>
                <th className="px-3 py-2.5">Barcode</th>
                <th className="px-3 py-2.5">Rate</th>
                <th className="px-3 py-2.5">GST</th>
                <th className="px-3 py-2.5">Stock</th>
                <th className="px-3 py-2.5">Label</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EDE6]">
              {products.map((p) => (
                <tr key={p.id} className={p.stockQty <= p.reorderLevel ? "bg-amber-50/50" : ""}>
                  <td className="px-3 py-2">
                    <div className="font-semibold text-[#112329]">{p.name}</div>
                    <div className="text-[10px] text-[#4E626A]">{p.sku} • HSN {p.hsnCode} {p.isLooseItem ? "• Scale" : ""}</div>
                  </td>
                  <td className="px-3 py-2 font-mono-num text-[11px]">{p.barcode}</td>
                  <td className="px-3 py-2 font-mono-num font-semibold">₹{p.sellingPrice}/{p.unit}</td>
                  <td className="px-3 py-2 font-mono-num">{p.gstRate}%</td>
                  <td className="px-3 py-2 font-mono-num font-bold">
                    <span className={p.stockQty <= p.reorderLevel ? "text-amber-700" : "text-emerald-700"}>
                      {p.stockQty} {p.unit}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <button
                      onClick={() => setBarcodePick(p)}
                      className="rounded-lg bg-[#EBF2F3] px-2 py-1 text-[10px] font-semibold text-[#0E5A68]"
                    >
                      Generate
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Printable Barcode Sticker Preview */}
        <div className="rounded-2xl border border-[#DFDBD2] bg-white p-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-[#112329]">Built-in Barcode Sticker</h4>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 rounded-lg bg-[#112329] px-2.5 py-1 text-[11px] font-semibold text-white"
            >
              <Printer className="h-3 w-3" />
              Print
            </button>
          </div>
          {barcodePick && (
            <div className="print-invoice-root mt-4 rounded-xl border border-dashed border-[#0E5A68]/40 bg-white p-4 text-center">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-[#4E626A]">
                BEEVIS SUPERMARKET • CHALIYAM
              </p>
              <p className="mt-1 text-sm font-bold text-[#112329]">{barcodePick.name}</p>
              <p className="font-mono-num text-base font-bold text-[#0E5A68]">
                MRP ₹{barcodePick.mrp} • Sale ₹{barcodePick.sellingPrice}/{barcodePick.unit}
              </p>
              <div className="mt-2 flex justify-center">
                <BarcodeSvg value={barcodePick.barcode} height={46} className="w-full max-w-[240px]" />
              </div>
              <p className="mt-1 text-[10px] text-[#4E626A]">HSN: {barcodePick.hsnCode} | Incl. GST {barcodePick.gstRate}%</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function PurchasesTab({
  suppliers,
  purchases,
  ledger,
  onReload,
}: {
  suppliers: PosSupplierDTO[];
  purchases: PosPurchaseDTO[];
  ledger: PosLedgerDTO[];
  onReload: () => void;
}) {
  const [msg, setMsg] = useState<string | null>(null);
  const [purForm, setPurForm] = useState({
    supplierId: suppliers[0]?.id || "",
    invoiceNumber: `INV-${Date.now().toString().slice(-4)}`,
    invoiceDate: new Date().toISOString().slice(0, 10),
    taxableAmount: 5000,
    gstRate: 5,
    isInterstate: false,
    paidAmount: 0,
    itemSummary: "Groceries & staples restock",
  });
  const [payForm, setPayForm] = useState({
    supplierId: suppliers[0]?.id || "",
    amount: 1000,
    reference: "UPI-SETTLE",
  });

  const supName = (id: string) => suppliers.find((s) => s.id === id)?.name || id;
  const estGst = (Number(purForm.taxableAmount) * Number(purForm.gstRate)) / 100;

  const submitPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/pos/purchases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add_purchase",
        ...purForm,
        taxableAmount: Number(purForm.taxableAmount),
        gstRate: Number(purForm.gstRate),
        paidAmount: Number(purForm.paidAmount),
      }),
    });
    const data = await res.json();
    setMsg(res.ok ? `Purchase logged! ITC GST ₹${(data.cgst + data.sgst + data.igst).toFixed(2)}` : data.error);
    if (res.ok) onReload();
  };

  const submitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/pos/purchases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "record_payment", ...payForm, amount: Number(payForm.amount) }),
    });
    const data = await res.json();
    setMsg(res.ok ? "Supplier payment recorded in ledger!" : data.error);
    if (res.ok) onReload();
  };

  return (
    <div className="space-y-6">
      {msg && <div className="rounded-xl bg-[#EBF2F3] px-4 py-2 text-xs font-semibold text-[#083A44]">{msg}</div>}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <form onSubmit={submitPurchase} className="space-y-3 rounded-2xl border border-[#DFDBD2] bg-white p-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#112329]">
            <Truck className="h-4 w-4 text-[#0E5A68]" />
            Purchase Bill Entry (Auto GST ITC)
          </h3>
          <div className="grid grid-cols-2 gap-2.5">
            <select value={purForm.supplierId} onChange={(e) => setPurForm({ ...purForm, supplierId: e.target.value })} className="rounded-lg border border-[#DFDBD2] px-2.5 py-2 text-xs">
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <input required value={purForm.invoiceNumber} onChange={(e) => setPurForm({ ...purForm, invoiceNumber: e.target.value })} placeholder="Invoice #" className="rounded-lg border border-[#DFDBD2] px-2.5 py-2 text-xs" />
            <input type="number" required value={purForm.taxableAmount} onChange={(e) => setPurForm({ ...purForm, taxableAmount: Number(e.target.value) })} placeholder="Taxable ₹" className="rounded-lg border border-[#DFDBD2] px-2.5 py-2 text-xs" />
            <select value={purForm.gstRate} onChange={(e) => setPurForm({ ...purForm, gstRate: Number(e.target.value) })} className="rounded-lg border border-[#DFDBD2] px-2.5 py-2 text-xs">
              {[0, 5, 12, 18, 28].map((g) => <option key={g} value={g}>GST {g}%</option>)}
            </select>
            <input type="number" value={purForm.paidAmount} onChange={(e) => setPurForm({ ...purForm, paidAmount: Number(e.target.value) })} placeholder="Paid now ₹" className="rounded-lg border border-[#DFDBD2] px-2.5 py-2 text-xs" />
            <input required value={purForm.itemSummary} onChange={(e) => setPurForm({ ...purForm, itemSummary: e.target.value })} placeholder="Item summary" className="rounded-lg border border-[#DFDBD2] px-2.5 py-2 text-xs" />
          </div>
          <label className="flex items-center gap-2 text-xs text-[#4E626A]">
            <input type="checkbox" checked={purForm.isInterstate} onChange={(e) => setPurForm({ ...purForm, isInterstate: e.target.checked })} />
            Interstate IGST (otherwise splits CGST + SGST 50/50)
          </label>
          <p className="rounded-lg bg-[#F7F5F0] px-3 py-2 font-mono-num text-xs">
            ITC Preview: {purForm.isInterstate ? `IGST ₹${estGst.toFixed(2)}` : `CGST ₹${(estGst / 2).toFixed(2)} + SGST ₹${(estGst / 2).toFixed(2)}`} • Gross ₹{(Number(purForm.taxableAmount) + estGst).toFixed(2)}
          </p>
          <button type="submit" className="w-full rounded-xl bg-[#0E5A68] py-2 text-xs font-semibold text-white">
            Record Purchase &amp; Claim ITC
          </button>
        </form>

        <div className="space-y-4">
          <div className="rounded-2xl border border-[#DFDBD2] bg-white p-5">
            <h3 className="text-sm font-bold text-[#112329]">Supplier Ledger Balances</h3>
            <div className="mt-3 space-y-2">
              {suppliers.map((s) => (
                <div key={s.id} className="flex items-center justify-between rounded-xl bg-[#F7F5F0] px-3 py-2 text-xs">
                  <div>
                    <div className="font-bold">{s.name}</div>
                    <div className="font-mono-num text-[10px] text-[#4E626A]">{s.gstin || "No GSTIN"} • {s.phone}</div>
                  </div>
                  <span className={cn("font-mono-num font-bold", s.balanceDue > 0 ? "text-[#C95B2B]" : "text-emerald-700")}>
                    Due {formatInr(s.balanceDue)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={submitPayment} className="grid grid-cols-3 gap-2 rounded-2xl border border-[#DFDBD2] bg-white p-4">
            <select value={payForm.supplierId} onChange={(e) => setPayForm({ ...payForm, supplierId: e.target.value })} className="rounded-lg border border-[#DFDBD2] px-2 py-1.5 text-xs">
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <input type="number" required value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: Number(e.target.value) })} className="rounded-lg border border-[#DFDBD2] px-2 py-1.5 text-xs" />
            <button type="submit" className="rounded-lg bg-[#112329] text-xs font-semibold text-white">Pay Due</button>
          </form>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="overflow-x-auto rounded-2xl border border-[#DFDBD2] bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F7F5F0] text-[10px] uppercase text-[#4E626A]">
              <tr><th className="px-3 py-2">Invoice</th><th className="px-3 py-2">Supplier</th><th className="px-3 py-2">ITC</th><th className="px-3 py-2">Total</th><th className="px-3 py-2">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-[#F0EDE6]">
              {purchases.map((p) => (
                <tr key={p.id}>
                  <td className="px-3 py-2 font-mono-num">{p.invoiceNumber}</td>
                  <td className="px-3 py-2">{supName(p.supplierId)}</td>
                  <td className="px-3 py-2 font-mono-num text-emerald-700">₹{(p.cgstAmount + p.sgstAmount + p.igstAmount).toFixed(0)}</td>
                  <td className="px-3 py-2 font-mono-num font-bold">{formatInr(p.totalAmount)}</td>
                  <td className="px-3 py-2 uppercase text-[10px] font-bold">{p.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="overflow-x-auto rounded-2xl border border-[#DFDBD2] bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F7F5F0] text-[10px] uppercase text-[#4E626A]">
              <tr><th className="px-3 py-2">Date</th><th className="px-3 py-2">Supplier</th><th className="px-3 py-2">Type</th><th className="px-3 py-2">Amount</th></tr>
            </thead>
            <tbody className="divide-y divide-[#F0EDE6]">
              {ledger.slice(0, 8).map((l) => (
                <tr key={l.id}>
                  <td className="px-3 py-2">{formatShortDate(l.createdAt)}</td>
                  <td className="px-3 py-2">{supName(l.supplierId)}</td>
                  <td className="px-3 py-2 uppercase text-[10px] font-semibold">{l.type}</td>
                  <td className={cn("px-3 py-2 font-mono-num font-bold", l.amount < 0 ? "text-emerald-700" : "text-[#112329]")}>
                    {formatInr(l.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function LoyaltyOffersTab({
  customers,
  offers,
  onReload,
}: {
  customers: PosCustomerDTO[];
  offers: PosOfferDTO[];
  onReload: () => void;
}) {
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", type: "festival_percent", value: 10, minCartValue: 300 });

  const toggleOffer = async (id: string, isActive: boolean) => {
    const res = await fetch("/api/pos/offers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isActive: !isActive }),
    });
    if (res.ok) onReload();
    else setMsg("Sign in as POS Manager/Admin to toggle offers.");
  };

  const addOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/pos/offers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, value: Number(form.value), minCartValue: Number(form.minCartValue) }),
    });
    const data = await res.json();
    setMsg(res.ok ? "Offer created!" : data.error);
    if (res.ok) {
      setForm({ name: "", type: "festival_percent", value: 10, minCartValue: 300 });
      onReload();
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        <h3 className="flex items-center gap-2 text-base font-bold text-[#112329]">
          <Tag className="h-4.5 w-4.5 text-[#C95B2B]" />
          Configurable Offers (BOGO / Combo / Festival)
        </h3>
        {msg && <p className="rounded-lg bg-[#EBF2F3] px-3 py-2 text-xs text-[#083A44]">{msg}</p>}
        <div className="space-y-2">
          {offers.map((o) => (
            <div key={o.id} className="flex items-center justify-between rounded-2xl border border-[#DFDBD2] bg-white p-4">
              <div>
                <div className="text-sm font-bold text-[#112329]">{o.name}</div>
                <div className="text-xs text-[#4E626A]">
                  Type: {o.type.replace(/_/g, " ")} • Value: {o.value}{o.type === "festival_percent" ? "%" : o.type === "bogo" ? " free" : "₹"} • Min ₹{o.minCartValue}
                </div>
              </div>
              <button
                onClick={() => toggleOffer(o.id, o.isActive)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-bold",
                  o.isActive ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"
                )}
              >
                {o.isActive ? "ON" : "OFF"}
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={addOffer} className="grid grid-cols-2 gap-2.5 rounded-2xl border border-[#DFDBD2] bg-white p-4">
          <input required placeholder="Offer Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="col-span-2 rounded-lg border border-[#DFDBD2] px-2.5 py-2 text-xs" />
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="rounded-lg border border-[#DFDBD2] px-2.5 py-2 text-xs">
            <option value="festival_percent">Festival Discount %</option>
            <option value="bogo">Buy 1 Get 1 (BOGO)</option>
            <option value="combo">Combo Flat ₹ Off</option>
            <option value="flat_min_cart">Flat Min-Cart ₹ Off</option>
          </select>
          <input type="number" placeholder="Value" value={form.value} onChange={(e) => setForm({ ...form, value: Number(e.target.value) })} className="rounded-lg border border-[#DFDBD2] px-2.5 py-2 text-xs" />
          <button type="submit" className="col-span-2 rounded-xl bg-[#0E5A68] py-2 text-xs font-semibold text-white">
            Create Offer
          </button>
        </form>
      </div>

      <div>
        <h3 className="text-base font-bold text-[#112329]">Phone-Number Loyalty Ledger</h3>
        <p className="text-xs text-[#4E626A]">Earn 1 point per ₹100 spent; redeem 1 point = ₹1 discount at checkout.</p>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-[#DFDBD2] bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F7F5F0] text-[10px] uppercase text-[#4E626A]">
              <tr><th className="px-3 py-2">Customer</th><th className="px-3 py-2">Phone</th><th className="px-3 py-2">Points</th><th className="px-3 py-2">Lifetime Spend</th></tr>
            </thead>
            <tbody className="divide-y divide-[#F0EDE6]">
              {customers.map((c) => (
                <tr key={c.id}>
                  <td className="px-3 py-2.5 font-semibold">{c.name}</td>
                  <td className="px-3 py-2.5 font-mono-num">{c.phone}</td>
                  <td className="px-3 py-2.5 font-mono-num font-bold text-[#C95B2B]">{c.loyaltyPoints} pts</td>
                  <td className="px-3 py-2.5 font-mono-num">{formatInr(c.totalSpent)} ({c.visitCount} visits)</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function ReportsTab({ reports }: { reports: PosReportsDTO | null }) {
  if (!reports) return <p className="text-sm text-[#4E626A]">Loading GSTR-1 / GSTR-3B reports...</p>;

  const exportCsv = () => {
    const rows = [
      ["GST Slab %", "Taxable Value", "CGST", "SGST", "Total"],
      ...reports.gstr1.map((r) => [r.rate, r.taxable, r.cgst, r.sgst, r.total]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chaliyam-gstr1-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold text-[#112329]">GSTR-1, GSTR-3B &amp; Profit / Loss Analytics</h3>
        <button onClick={exportCsv} className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E5A68] px-3.5 py-2 text-xs font-semibold text-white">
          <Download className="h-3.5 w-3.5" />
          Export GSTR-1 CSV
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#DFDBD2] bg-white p-4">
          <p className="text-xs text-[#4E626A]">Total Sales Revenue</p>
          <p className="mt-1 font-mono-num text-2xl font-bold text-[#112329]">{formatInr(reports.summary.totalRevenue)}</p>
          <p className="text-[11px] text-[#0E5A68]">{reports.summary.totalBills} bills</p>
        </div>
        <div className="rounded-2xl border border-[#DFDBD2] bg-white p-4">
          <p className="text-xs text-[#4E626A]">Gross Profit (P&amp;L)</p>
          <p className="mt-1 font-mono-num text-2xl font-bold text-emerald-700">{formatInr(reports.summary.grossProfit)}</p>
          <p className="text-[11px] text-[#4E626A]">{reports.summary.marginPercent}% margin</p>
        </div>
        <div className="rounded-2xl border border-[#DFDBD2] bg-white p-4">
          <p className="text-xs text-[#4E626A]">Output GST (Sales)</p>
          <p className="mt-1 font-mono-num text-2xl font-bold text-[#112329]">{formatInr(reports.gstr3b.outputTotal)}</p>
          <p className="text-[11px] text-[#4E626A]">CGST+SGST</p>
        </div>
        <div className="rounded-2xl border border-[#DFDBD2] bg-white p-4">
          <p className="text-xs text-[#4E626A]">GSTR-3B Net Position</p>
          <p className={cn("mt-1 font-mono-num text-2xl font-bold", reports.gstr3b.netPayableOrCredit > 0 ? "text-[#C95B2B]" : "text-emerald-700")}>
            {formatInr(Math.abs(reports.gstr3b.netPayableOrCredit))}
          </p>
          <p className="text-[11px] text-[#4E626A]">
            {reports.gstr3b.netPayableOrCredit > 0 ? "Payable" : "ITC Credit Surplus"} (ITC {formatInr(reports.gstr3b.inputItcTotal)})
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#DFDBD2] bg-white p-4">
          <h4 className="mb-3 text-sm font-bold text-[#112329]">Daily Sales Trend</h4>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={reports.dailySales}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAE6DC" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="revenue" fill="#0E5A68" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[#DFDBD2] bg-white p-4">
          <h4 className="mb-3 text-sm font-bold text-[#112329]">GSTR-1 Rate-Wise Summary</h4>
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F7F5F0] text-[10px] uppercase text-[#4E626A]">
              <tr><th className="px-2 py-2">Slab</th><th className="px-2 py-2">Taxable</th><th className="px-2 py-2">CGST</th><th className="px-2 py-2">SGST</th><th className="px-2 py-2">Total</th></tr>
            </thead>
            <tbody className="divide-y divide-[#F0EDE6]">
              {reports.gstr1.map((r) => (
                <tr key={r.rate}>
                  <td className="px-2 py-2 font-mono-num font-bold">{r.rate}%</td>
                  <td className="px-2 py-2 font-mono-num">₹{r.taxable.toFixed(2)}</td>
                  <td className="px-2 py-2 font-mono-num">₹{r.cgst.toFixed(2)}</td>
                  <td className="px-2 py-2 font-mono-num">₹{r.sgst.toFixed(2)}</td>
                  <td className="px-2 py-2 font-mono-num font-semibold">₹{r.total.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <h4 className="mb-2 mt-5 text-sm font-bold text-[#112329]">Counter-Wise Breakdown</h4>
          <div className="flex flex-wrap gap-2">
            {reports.counterWise.map((c) => (
              <div key={c.counterId} className="rounded-xl bg-[#F7F5F0] px-3 py-2 text-xs">
                <strong>{c.counterId}</strong>: {formatInr(c.total)} ({c.bills} bills)
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#DFDBD2] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F7F5F0] text-[10px] uppercase text-[#4E626A]">
            <tr><th className="px-3 py-2">Item</th><th className="px-3 py-2">Qty Sold</th><th className="px-3 py-2">Revenue</th><th className="px-3 py-2">Est. Cost</th><th className="px-3 py-2">Profit</th></tr>
          </thead>
          <tbody className="divide-y divide-[#F0EDE6]">
            {reports.itemWise.slice(0, 10).map((it) => (
              <tr key={it.name}>
                <td className="px-3 py-2 font-semibold">{it.name}</td>
                <td className="px-3 py-2 font-mono-num">{it.qty}</td>
                <td className="px-3 py-2 font-mono-num">{formatInr(it.revenue)}</td>
                <td className="px-3 py-2 font-mono-num">{formatInr(it.cost)}</td>
                <td className="px-3 py-2 font-mono-num font-bold text-emerald-700">{formatInr(it.profit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function OutboxTab({
  outbox,
  onSyncNow,
  onResendDuplicate,
  syncing,
}: {
  outbox: OfflineSaleRecord[];
  onSyncNow: () => void;
  onResendDuplicate: (sale: OfflineSaleRecord) => void;
  syncing: boolean;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DFDBD2] bg-white p-4">
        <div>
          <h3 className="flex items-center gap-2 text-base font-bold text-[#112329]">
            <CloudOff className="h-4.5 w-4.5 text-[#0E5A68]" />
            Offline-First Outbox Queue (Idempotent Sync)
          </h3>
          <p className="text-xs text-[#4E626A]">
            Every bill uses composite idempotency key <code className="rounded bg-[#F7F5F0] px-1 font-mono-num">client_sale_id + tenant_id</code> so retries never double-charge or double-deduct stock.
          </p>
        </div>
        <button
          onClick={onSyncNow}
          disabled={syncing}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E5A68] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", syncing && "animate-spin")} />
          Sync Pending Now
        </button>
      </div>

      {outbox.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#DFDBD2] bg-white p-10 text-center text-sm text-[#4E626A]">
          No queued offline sales yet. Toggle Offline mode or complete a bill on the Counter tab to see the Outbox in action!
        </div>
      ) : (
        <div className="space-y-2.5">
          {outbox.map((sale) => (
            <div key={sale.clientSaleId} className="flex flex-col gap-2 rounded-2xl border border-[#DFDBD2] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-num text-sm font-bold text-[#112329]">{sale.invoiceNumber}</span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                      sale.syncStatus === "synced"
                        ? "bg-emerald-50 text-emerald-700"
                        : sale.syncStatus === "duplicate_ignored"
                          ? "bg-sky-50 text-sky-700"
                          : sale.syncStatus === "error"
                            ? "bg-rose-50 text-rose-700"
                            : "bg-amber-50 text-amber-800"
                    )}
                  >
                    {sale.syncStatus === "synced" && <CheckCircle2 className="h-3 w-3" />}
                    {sale.syncStatus}
                  </span>
                </div>
                <p className="mt-0.5 font-mono-num text-[11px] text-[#4E626A]">
                  Key: {sale.clientSaleId} | Tenant: {sale.tenantId}
                </p>
                {sale.syncMessage && <p className="text-[11px] text-[#0E5A68]">{sale.syncMessage}</p>}
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono-num text-base font-bold">{formatInr(sale.grandTotal)}</span>
                <button
                  onClick={() => onResendDuplicate(sale)}
                  className="rounded-lg border border-[#DFDBD2] px-2.5 py-1.5 text-[11px] font-semibold text-[#112329] hover:bg-[#EBF2F3]"
                >
                  Test Duplicate Key
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
