"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Search,
  Wifi,
  WifiOff,
  Scale,
  PauseCircle,
  PlayCircle,
  Trash2,
  Plus,
  Minus,
  Printer,
  Download,
  MessageCircle,
  Smartphone,
  RefreshCw,
  CheckCircle2,
  Keyboard,
  Barcode,
  X,
  Lock,
  ShieldCheck,
  Store,
} from "lucide-react";
import {
  idbDelete,
  idbGetAll,
  idbPut,
  type HeldBillRecord,
  type OfflineSaleRecord,
} from "@/lib/pos/indexeddb";
import { buildPosShareMessage, downloadPosPdfInvoice } from "@/lib/pos/pdf-invoice";
import {
  InventoryTab,
  LoyaltyOffersTab,
  OutboxTab,
  PurchasesTab,
  ReportsTab,
  type PosBatchDTO,
  type PosCustomerDTO,
  type PosLedgerDTO,
  type PosOfferDTO,
  type PosProductDTO,
  type PosPurchaseDTO,
  type PosReportsDTO,
  type PosSupplierDTO,
} from "./PosSubTabs";
import { cn } from "@/lib/utils";

interface CartLine {
  productId: string;
  name: string;
  hsnCode: string;
  unit: string;
  rate: number;
  cost: number;
  gstRate: number;
  qty: number;
  category: string;
}

type PosTab = "counter" | "inventory" | "purchases" | "loyalty" | "reports" | "outbox";

export function PosWorkspace({
  initialTenantId = "",
  initialDirectoryId,
  isAdmin: initialIsAdmin = false,
}: {
  initialTenantId?: string;
  initialDirectoryId?: string;
  isAdmin?: boolean;
}) {
  const [tab, setTab] = useState<PosTab>("counter");
  const [authenticated, setAuthenticated] = useState(false);
  const [isAdmin, setIsAdmin] = useState(initialIsAdmin);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [tenantId, setTenantId] = useState(initialTenantId);
  const [tenant, setTenant] = useState<{
    id: string;
    name: string;
    gstin?: string | null;
    phone?: string | null;
    address?: string | null;
  }>({ id: initialTenantId, name: "Loading Store POS..." });
  const [linkedListing, setLinkedListing] = useState<{
    id: string;
    slug: string;
    name: string;
  } | null>(null);
  const [availableTenants, setAvailableTenants] = useState<Array<{ id: string; name: string }>>([]);
  const [allDirectoryBusinesses, setAllDirectoryBusinesses] = useState<
    Array<{ id: string; slug: string; name: string; category: string; tenantId: string | null }>
  >([]);
  const [counterId, setCounterId] = useState("COUNTER-1");

  const [products, setProducts] = useState<PosProductDTO[]>([]);
  const [batches, setBatches] = useState<PosBatchDTO[]>([]);
  const [suppliers, setSuppliers] = useState<PosSupplierDTO[]>([]);
  const [purchases, setPurchases] = useState<PosPurchaseDTO[]>([]);
  const [ledger, setLedger] = useState<PosLedgerDTO[]>([]);
  const [customers, setCustomers] = useState<PosCustomerDTO[]>([]);
  const [offers, setOffers] = useState<PosOfferDTO[]>([]);
  const [reports, setReports] = useState<PosReportsDTO | null>(null);

  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [browserOnline, setBrowserOnline] = useState(true);
  const isOnline = browserOnline && !simulatedOffline;

  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("All");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [heldBills, setHeldBills] = useState<HeldBillRecord[]>([]);
  const [outbox, setOutbox] = useState<OfflineSaleRecord[]>([]);
  const [showHeld, setShowHeld] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Weighing scale state (Web Serial API + manual/simulated digital scale)
  const [scaleWeight, setScaleWeight] = useState(1.0);
  const [scaleTare, setScaleTare] = useState(0);
  const [scaleConnected, setScaleConnected] = useState(false);
  const [selectedScaleProduct, setSelectedScaleProduct] = useState<PosProductDTO | null>(null);

  // Loyalty & Multi-payment
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [loyaltyBalance, setLoyaltyBalance] = useState(0);
  const [payCash, setPayCash] = useState("");
  const [payUpi, setPayUpi] = useState("");
  const [payCard, setPayCard] = useState("");
  const [payLoyalty, setPayLoyalty] = useState("");
  const [invoiceModal, setInvoiceModal] = useState<OfflineSaleRecord | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const scanInputRef = useRef<HTMLInputElement>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const loadPosData = useCallback(async (opts?: string | { tenantId?: string; directoryId?: string }) => {
    const resolvedTid = typeof opts === "string" ? opts : opts?.tenantId || tenantId;
    const resolvedDirId = typeof opts === "object" ? opts?.directoryId : undefined;
    const qs = resolvedDirId
      ? `directoryId=${encodeURIComponent(resolvedDirId)}`
      : resolvedTid
        ? `tenantId=${encodeURIComponent(resolvedTid)}`
        : "";
    try {
      const bootRes = await fetch(`/api/pos/bootstrap${qs ? `?${qs}` : ""}`, { cache: "no-store" });
      if (bootRes.status === 401 || bootRes.status === 403) {
        const err = await bootRes.json().catch(() => ({}));
        setAuthenticated(false);
        setAccessError(err.error || "Sign in with an approved Business or Super Admin account.");
        return;
      }
      if (bootRes.ok) {
        const d = await bootRes.json();
        setAccessError(null);
        setAuthenticated(Boolean(d.authenticated));
        setIsAdmin(Boolean(d.isAdmin));
        setTenantId(d.tenantId);
        if (d.tenant) setTenant(d.tenant);
        setLinkedListing(d.linkedListing || null);
        setAvailableTenants(d.availableTenants || []);
        setAllDirectoryBusinesses(d.allDirectoryBusinesses || []);
        setProducts(d.products || []);
        setBatches(d.batches || []);
        setSuppliers(d.suppliers || []);
        setPurchases(d.purchases || []);
        setLedger(d.ledger || []);
        setCustomers(d.customers || []);
        setOffers(d.offers || []);
        const firstLoose = (d.products || []).find((p: PosProductDTO) => p.isLooseItem);
        setSelectedScaleProduct(firstLoose || null);
        for (const p of d.products || []) {
          idbPut("catalog_cache", p);
        }

        const repRes = await fetch(`/api/pos/reports?tenantId=${encodeURIComponent(d.tenantId)}`, {
          cache: "no-store",
        });
        if (repRes.ok) {
          setReports(await repRes.json());
        }
      }
    } catch {
      if (!authenticated) return;
      const cached = (await idbGetAll<PosProductDTO>("catalog_cache")).filter(
        (p) => !tenantId || p.tenantId === tenantId
      );
      if (cached.length > 0) setProducts(cached);
    }
  }, [tenantId, authenticated]);

  useEffect(() => {
    setBrowserOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    const onUp = () => setBrowserOnline(true);
    const onDown = () => setBrowserOnline(false);
    window.addEventListener("online", onUp);
    window.addEventListener("offline", onDown);
    loadPosData({ tenantId: initialTenantId, directoryId: initialDirectoryId });
    idbGetAll<HeldBillRecord>("held_bills").then(setHeldBills);
    idbGetAll<OfflineSaleRecord>("outbox").then((all) =>
      setOutbox(all.sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
    );
    return () => {
      window.removeEventListener("online", onUp);
      window.removeEventListener("offline", onDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Phone-based loyalty lookup
  useEffect(() => {
    const clean = customerPhone.replace(/\D/g, "");
    if (clean.length < 10) {
      setLoyaltyBalance(0);
      return;
    }
    const local = customers.find((c) => c.phone.endsWith(clean.slice(-10)));
    if (local) {
      setLoyaltyBalance(local.loyaltyPoints);
      if (!customerName) setCustomerName(local.name);
      return;
    }
    fetch(`/api/pos/customers?phone=${clean}&tenantId=${tenantId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.customer) {
          setLoyaltyBalance(d.customer.loyaltyPoints);
          if (!customerName) setCustomerName(d.customer.name);
        } else {
          setLoyaltyBalance(0);
        }
      })
      .catch(() => {});
  }, [customerPhone, customers, customerName, tenantId]);

  const addToCart = useCallback((p: PosProductDTO, qtyOverride?: number) => {
    const qty = qtyOverride ?? 1;
    if (qty <= 0) return;
    setCart((prev) => {
      const idx = prev.findIndex((l) => l.productId === p.id);
      if (idx >= 0) {
        return prev.map((l, i) =>
          i === idx ? { ...l, qty: Number((l.qty + qty).toFixed(3)) } : l
        );
      }
      return [
        ...prev,
        {
          productId: p.id,
          name: p.name,
          hsnCode: p.hsnCode,
          unit: p.unit,
          rate: p.sellingPrice,
          cost: p.purchasePrice,
          gstRate: p.gstRate,
          qty,
          category: p.category,
        },
      ];
    });
  }, []);

  const totals = useMemo(() => {
    let subtotal = 0;
    let cgst = 0;
    let sgst = 0;
    const enrichedItems = cart.map((line) => {
      const lineTotal = Number((line.qty * line.rate).toFixed(2));
      const base = lineTotal / (1 + line.gstRate / 100);
      const gst = lineTotal - base;
      subtotal += lineTotal;
      cgst += gst / 2;
      sgst += gst / 2;
      return {
        productId: line.productId,
        name: line.name,
        hsnCode: line.hsnCode,
        qty: line.qty,
        unit: line.unit,
        rate: line.rate,
        cost: line.cost,
        gstRate: line.gstRate,
        lineTotal,
        gstAmount: Number(gst.toFixed(2)),
      };
    });

    // Auto-calculate active configurable offers (BOGO, Combo, Festival %, flat min cart)
    let discountTotal = 0;
    const appliedOffers: string[] = [];
    for (const off of offers.filter((o) => o.isActive)) {
      if (off.type === "festival_percent" && subtotal >= off.minCartValue) {
        const d = Number(((subtotal * off.value) / 100).toFixed(2));
        discountTotal += d;
        appliedOffers.push(`${off.name} (-₹${d})`);
      } else if (off.type === "bogo" && off.targetProductId) {
        const line = cart.find((c) => c.productId === off.targetProductId);
        if (line && line.qty >= 2) {
          const freeUnits = Math.floor(line.qty / 2);
          const d = Number((freeUnits * line.rate).toFixed(2));
          discountTotal += d;
          appliedOffers.push(`${off.name} (-₹${d})`);
        }
      } else if (off.type === "combo" && subtotal >= off.minCartValue) {
        const nameLower = off.name.toLowerCase();
        const hasTargetCat = !off.targetCategory || cart.some((c) => c.category === off.targetCategory);
        const needsTea = nameLower.includes("tea");
        const hasTea = !needsTea || cart.some((c) => c.category === "Beverages" || c.name.toLowerCase().includes("tea"));
        if (hasTargetCat && hasTea) {
          discountTotal += off.value;
          appliedOffers.push(`${off.name} (-₹${off.value})`);
        }
      } else if (off.type === "flat_min_cart" && subtotal >= off.minCartValue) {
        if (!off.targetCategory || cart.some((c) => c.category === off.targetCategory)) {
          discountTotal += off.value;
          appliedOffers.push(`${off.name} (-₹${off.value})`);
        }
      }
    }

    const netAfterOffer = Math.max(0, subtotal - discountTotal);
    const grandTotal = Math.round(netAfterOffer);
    const roundOff = Number((grandTotal - netAfterOffer).toFixed(2));
    const taxableTotal = Number((netAfterOffer - cgst - sgst).toFixed(2));
    const loyaltyEarned = Math.floor(grandTotal / 100);

    return {
      enrichedItems,
      subtotal: Number(subtotal.toFixed(2)),
      discountTotal: Number(discountTotal.toFixed(2)),
      appliedOffers,
      taxableTotal: Math.max(0, taxableTotal),
      cgstTotal: Number(cgst.toFixed(2)),
      sgstTotal: Number(sgst.toFixed(2)),
      roundOff,
      grandTotal,
      loyaltyEarned,
    };
  }, [cart, offers]);

  const holdCurrentBill = useCallback(async () => {
    if (cart.length === 0) return;
    const held: HeldBillRecord = {
      id: `hold_${Date.now()}`,
      label: customerName || customerPhone || `Bill #${heldBills.length + 1} (${cart.length} items)`,
      counterId,
      customerPhone,
      customerName,
      items: cart.map((item) => ({
        productId: item.productId,
        name: item.name,
        hsnCode: item.hsnCode,
        unit: item.unit,
        rate: item.rate,
        cost: item.cost,
        gstRate: item.gstRate,
        qty: item.qty,
      })),
      createdAt: new Date().toISOString(),
    };
    await idbPut("held_bills", held);
    setHeldBills((prev) => [held, ...prev]);
    setCart([]);
    setCustomerName("");
    setCustomerPhone("");
    notify("Bill parked to Hold Queue (F8 to resume).");
  }, [cart, customerName, customerPhone, heldBills.length, counterId]);

  const resumeHeldBill = async (bill: HeldBillRecord) => {
    setCart(
      bill.items.map((it) => ({
        ...it,
        category: products.find((p) => p.id === it.productId)?.category || "General",
      }))
    );
    setCustomerPhone(bill.customerPhone);
    setCustomerName(bill.customerName);
    await idbDelete("held_bills", bill.id);
    setHeldBills((prev) => prev.filter((b) => b.id !== bill.id));
    setShowHeld(false);
    notify(`Resumed ${bill.label}`);
  };

  const syncSalesToServer = useCallback(
    async (records: OfflineSaleRecord[]) => {
      if (records.length === 0) return;
      setSyncing(true);
      try {
        const res = await fetch("/api/pos/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sales: records.map((r) => ({
              clientSaleId: r.clientSaleId,
              tenantId: r.tenantId,
              invoiceNumber: r.invoiceNumber,
              counterId: r.counterId,
              customerPhone: r.customerPhone,
              customerName: r.customerName,
              items: r.items,
              subtotal: r.subtotal,
              discountTotal: r.discountTotal,
              taxableTotal: r.taxableTotal,
              cgstTotal: r.cgstTotal,
              sgstTotal: r.sgstTotal,
              roundOff: r.roundOff,
              grandTotal: r.grandTotal,
              payments: r.payments,
              loyaltyEarned: r.loyaltyEarned,
              loyaltyRedeemed: r.loyaltyRedeemed,
              syncedFromOffline: r.syncedFromOffline,
              createdAt: r.createdAt,
            })),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          notify(data.error || "Sign in with POS Staff credentials to sync queued bills.");
          return;
        }
        const byId = new Map(
          (data.results as Array<{ clientSaleId: string; status: OfflineSaleRecord["syncStatus"]; message?: string }>).map(
            (x) => [x.clientSaleId, x]
          )
        );
        const updated = await Promise.all(
          outbox.map(async (item) => {
            const match = byId.get(item.clientSaleId);
            if (!match) return item;
            const next = { ...item, syncStatus: match.status, syncMessage: match.message };
            await idbPut("outbox", next);
            return next;
          })
        );
        setOutbox(updated);
        const syncedCnt = data.results.filter((x: { status: string }) => x.status === "synced").length;
        const dupCnt = data.results.filter((x: { status: string }) => x.status === "duplicate_ignored").length;
        notify(`Outbox synced: ${syncedCnt} new, ${dupCnt} duplicate(s) prevented.`);
        loadPosData();
      } catch {
        notify("Offline — sales remain safely queued in IndexedDB Outbox.");
      } finally {
        setSyncing(false);
      }
    },
    [outbox, loadPosData]
  );

  const completeSale = useCallback(async () => {
    if (cart.length === 0) return;
    const cashNum = Number(payCash || 0);
    const upiNum = Number(payUpi || 0);
    const cardNum = Number(payCard || 0);
    const loyNum = Math.min(loyaltyBalance, Number(payLoyalty || 0));
    const enteredTotal = cashNum + upiNum + cardNum + loyNum;

    // Default to exact Cash if cashier hits F9/Checkout immediately for zero-mouse speed!
    const payments: OfflineSaleRecord["payments"] =
      enteredTotal === 0
        ? [{ method: "cash", amount: totals.grandTotal }]
        : [
            ...(cashNum > 0 ? [{ method: "cash" as const, amount: cashNum }] : []),
            ...(upiNum > 0 ? [{ method: "upi" as const, amount: upiNum, reference: "UPI-COUNTER" }] : []),
            ...(cardNum > 0 ? [{ method: "card" as const, amount: cardNum, reference: "POS-CARD" }] : []),
            ...(loyNum > 0 ? [{ method: "loyalty" as const, amount: loyNum }] : []),
          ];

    const clientSaleId = `chl_${tenantId}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const sale: OfflineSaleRecord = {
      clientSaleId,
      tenantId,
      invoiceNumber: `CHL-${counterId.slice(-1)}-${Date.now().toString().slice(-6)}`,
      counterId,
      customerPhone: customerPhone || null,
      customerName: customerName || null,
      items: totals.enrichedItems,
      subtotal: totals.subtotal,
      discountTotal: totals.discountTotal,
      taxableTotal: totals.taxableTotal,
      cgstTotal: totals.cgstTotal,
      sgstTotal: totals.sgstTotal,
      roundOff: totals.roundOff,
      grandTotal: totals.grandTotal,
      payments,
      loyaltyEarned: totals.loyaltyEarned,
      loyaltyRedeemed: Math.round(loyNum),
      syncedFromOffline: !isOnline,
      syncStatus: "pending",
      syncMessage: isOnline ? "Queued for cloud sync" : "Saved offline in IndexedDB Outbox",
      createdAt: new Date().toISOString(),
    };

    await idbPut("outbox", sale);
    setOutbox((prev) => [sale, ...prev]);
    setInvoiceModal(sale);
    setCart([]);
    setPayCash("");
    setPayUpi("");
    setPayCard("");
    setPayLoyalty("");
    setCustomerPhone("");
    setCustomerName("");

    if (isOnline && authenticated) {
      await syncSalesToServer([sale]);
    } else {
      notify(isOnline ? "Saved to Outbox! Sign in as POS staff to push to cloud." : "Saved Offline to IndexedDB Outbox!");
    }
  }, [
    cart,
    payCash,
    payUpi,
    payCard,
    payLoyalty,
    loyaltyBalance,
    totals,
    tenantId,
    counterId,
    customerPhone,
    customerName,
    isOnline,
    authenticated,
    syncSalesToServer,
  ]);

  // Zero-mouse keyboard shortcuts (F1, F2, F4, F8, F9)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F1") {
        e.preventDefault();
        setTab("counter");
        scanInputRef.current?.focus();
      } else if (e.key === "F2") {
        e.preventDefault();
        if (selectedScaleProduct) {
          const net = Math.max(0.05, Number((scaleWeight - scaleTare).toFixed(3)));
          addToCart(selectedScaleProduct, net);
          notify(`Scale added ${net} ${selectedScaleProduct.unit} of ${selectedScaleProduct.name}`);
        }
      } else if (e.key === "F4") {
        e.preventDefault();
        holdCurrentBill();
      } else if (e.key === "F8") {
        e.preventDefault();
        setShowHeld((v) => !v);
      } else if (e.key === "F9") {
        e.preventDefault();
        completeSale();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedScaleProduct, scaleWeight, scaleTare, addToCart, holdCurrentBill, completeSale]);

  const handleBarcodeEnter = (e: React.FormEvent) => {
    e.preventDefault();
    const q = search.trim().toLowerCase();
    if (!q) return;
    const exact = products.find(
      (p) => p.barcode.toLowerCase() === q || p.sku.toLowerCase() === q
    );
    const match =
      exact ||
      products.find((p) => p.name.toLowerCase().includes(q));
    if (match) {
      addToCart(match, match.isLooseItem ? Math.max(0.1, scaleWeight - scaleTare) : 1);
      setSearch("");
      notify(`Added ${match.name}`);
    } else {
      notify("No SKU or barcode match found.");
    }
  };

  const connectWebSerialScale = async () => {
    try {
      const nav = navigator as Navigator & { serial?: { requestPort: () => Promise<unknown> } };
      if (!nav.serial) {
        notify("Web Serial unavailable in this browser — using live digital scale simulator.");
        return;
      }
      await nav.serial.requestPort();
      setScaleConnected(true);
      notify("Weighing scale connected via Web Serial!");
    } catch {
      notify("Scale connection cancelled — simulator active.");
    }
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== "All" && p.category !== catFilter) return false;
      if (!q) return true;
      return `${p.name} ${p.sku} ${p.barcode} ${p.category}`.toLowerCase().includes(q);
    });
  }, [products, search, catFilter]);

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(products.map((p) => p.category)))],
    [products]
  );

  const pendingOutboxCount = outbox.filter((o) => o.syncStatus === "pending").length;
  const paidEntered =
    Number(payCash || 0) + Number(payUpi || 0) + Number(payCard || 0) + Math.min(loyaltyBalance, Number(payLoyalty || 0));
  const balanceOrChange = paidEntered > 0 ? paidEntered - totals.grandTotal : 0;

  if (accessError) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="rounded-3xl border border-[#DFDBD2] bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FDF2EC] text-[#C95B2B]">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="font-display mt-4 text-2xl font-bold text-[#112329]">
            POS Terminal Locked
          </h1>
          <p className="mt-2 text-sm text-[#4E626A]">{accessError}</p>
          <Link
            href="/auth"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#0E5A68] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Go to Account &amp; Business Setup →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] px-3 py-5 sm:px-5">
      {/* Top Terminal Status Bar */}
      <div className="no-print flex flex-col gap-3 rounded-2xl border border-[#0E5A68]/20 bg-[#082A33] p-4 text-white shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#7FD1C8]">
              {isAdmin ? "Super Admin Multi-Business POS • All Stores" : "Offline-First GST POS • Business Store"}
            </p>
            <h1 className="font-display text-xl font-bold sm:text-2xl">{tenant.name}</h1>
          </div>
          {isAdmin && (availableTenants.length > 0 || allDirectoryBusinesses.length > 0) && (
            <select
              value={`tenant:${tenantId}`}
              onChange={(e) => {
                const val = e.target.value;
                setCart([]);
                if (val.startsWith("dir:")) {
                  loadPosData({ directoryId: val.slice(4) });
                } else if (val.startsWith("tenant:")) {
                  loadPosData({ tenantId: val.slice(7) });
                }
              }}
              aria-label="Switch Business POS Terminal"
              className="max-w-xs rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white ring-1 ring-white/20"
            >
              <optgroup label="Active POS Stores" className="text-[#112329]">
                {availableTenants.map((t) => (
                  <option key={t.id} value={`tenant:${t.id}`} className="text-[#112329]">
                    {t.name}
                  </option>
                ))}
              </optgroup>
              {allDirectoryBusinesses.length > 0 && (
                <optgroup label="All Chaliyam Directory Businesses" className="text-[#112329]">
                  {allDirectoryBusinesses.map((b) => (
                    <option
                      key={b.id}
                      value={b.tenantId ? `tenant:${b.tenantId}` : `dir:${b.id}`}
                      className="text-[#112329]"
                    >
                      {b.name} ({b.category})
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          )}
          <select
            value={counterId}
            onChange={(e) => setCounterId(e.target.value)}
            className="rounded-lg bg-white/10 px-2.5 py-1.5 font-mono-num text-xs font-semibold text-white ring-1 ring-white/20"
          >
            <option value="COUNTER-1" className="text-[#112329]">COUNTER-1</option>
            <option value="COUNTER-2" className="text-[#112329]">COUNTER-2</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            onClick={() => setSimulatedOffline((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl px-3 py-2 font-semibold transition",
              isOnline ? "bg-emerald-600/90 text-white" : "bg-[#C95B2B] text-white"
            )}
          >
            {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {isOnline ? "Online (Click to test Offline)" : "Offline Mode (Outbox Active)"}
          </button>

          <button
            onClick={() => {
              setTab("outbox");
              if (isOnline && pendingOutboxCount > 0) {
                syncSalesToServer(outbox.filter((o) => o.syncStatus === "pending"));
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 font-semibold hover:bg-white/25"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", syncing && "animate-spin")} />
            Outbox: {pendingOutboxCount}
          </button>

          {linkedListing && (
            <Link
              href={`/directory/${linkedListing.slug}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 px-3 py-2 font-semibold text-[#E6F4F5] hover:bg-white/10"
            >
              <Store className="h-3.5 w-3.5" />
              Shop Page &amp; Ads
            </Link>
          )}

          {isAdmin && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C95B2B] px-3 py-2 font-bold text-white hover:bg-[#A9491F]"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Admin Panel
            </Link>
          )}
        </div>
      </div>

      {/* Keyboard Hints & Module Tabs */}
      <div className="no-print mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {[
            { id: "counter", label: "POS Counter" },
            { id: "inventory", label: "Inventory & Barcodes" },
            { id: "purchases", label: "Purchases & ITC" },
            { id: "loyalty", label: "Loyalty & Offers" },
            { id: "reports", label: "GSTR-1 / 3B & P&L" },
            { id: "outbox", label: `Outbox Queue (${outbox.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as PosTab)}
              className={cn(
                "shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition",
                tab === t.id
                  ? "bg-[#0E5A68] text-white shadow-xs"
                  : "border border-[#DFDBD2] bg-white text-[#4E626A] hover:text-[#112329]"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="hidden items-center gap-2 rounded-xl bg-[#EAE6DC]/70 px-3 py-1.5 font-mono-num text-[11px] text-[#112329] xl:flex">
          <Keyboard className="h-3.5 w-3.5 text-[#0E5A68]" />
          <span>F1 Scan</span>•<span>F2 Scale</span>•<span>F4 Hold</span>•<span>F8 Resume</span>•<span>F9 Checkout</span>
        </div>
      </div>

      {toast && (
        <div className="no-print mt-3 rounded-xl bg-[#0E5A68] px-4 py-2 text-xs font-semibold text-white shadow-sm">
          {toast}
        </div>
      )}

      {/* TAB CONTENT */}
      <div className="mt-5">
        {tab === "counter" && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* LEFT: Scanner, Scale & Product Grid */}
            <div className="space-y-4 lg:col-span-7">
              <form
                onSubmit={handleBarcodeEnter}
                className="flex items-center gap-2 rounded-2xl border-2 border-[#0E5A68]/30 bg-white px-3.5 py-2.5 shadow-2xs focus-within:border-[#0E5A68]"
              >
                <Barcode className="h-5 w-5 shrink-0 text-[#0E5A68]" />
                <input
                  ref={scanInputRef}
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Scan barcode or type item name / SKU + press Enter (F1)..."
                  className="w-full bg-transparent text-sm font-medium focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#0E5A68] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Search className="h-4 w-4" />
                </button>
              </form>

              {/* Weighing Scale Bar */}
              <div className="rounded-2xl border border-[#DFDBD2] bg-white p-3.5 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Scale className="h-4 w-4 text-[#C95B2B]" />
                    <span className="text-xs font-bold text-[#112329]">
                      Digital Weighing Scale {scaleConnected ? "(Web Serial Connected)" : "(Simulator / Loose Items)"}
                    </span>
                  </div>
                  <button
                    onClick={connectWebSerialScale}
                    className="rounded-lg bg-[#EBF2F3] px-2.5 py-1 text-[11px] font-semibold text-[#0E5A68]"
                  >
                    Connect USB/Serial Scale
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <select
                    value={selectedScaleProduct?.id || ""}
                    onChange={(e) =>
                      setSelectedScaleProduct(products.find((p) => p.id === e.target.value) || null)
                    }
                    className="col-span-2 rounded-lg border border-[#DFDBD2] px-2 py-1.5 text-xs sm:col-span-1"
                  >
                    {products.filter((p) => p.isLooseItem).map((p) => (
                      <option key={p.id} value={p.id}>{p.name} (₹{p.sellingPrice}/{p.unit})</option>
                    ))}
                  </select>
                  <label className="text-[10px] font-semibold text-[#4E626A]">
                    Gross (kg)
                    <input
                      type="number"
                      step="0.05"
                      min="0"
                      value={scaleWeight}
                      onChange={(e) => setScaleWeight(Number(e.target.value))}
                      className="mt-0.5 w-full rounded-lg border border-[#DFDBD2] px-2 py-1 font-mono-num text-xs font-bold text-[#112329]"
                    />
                  </label>
                  <label className="text-[10px] font-semibold text-[#4E626A]">
                    Tare (kg)
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={scaleTare}
                      onChange={(e) => setScaleTare(Number(e.target.value))}
                      className="mt-0.5 w-full rounded-lg border border-[#DFDBD2] px-2 py-1 font-mono-num text-xs font-bold text-[#112329]"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (!selectedScaleProduct) return;
                      const net = Math.max(0.05, Number((scaleWeight - scaleTare).toFixed(3)));
                      addToCart(selectedScaleProduct, net);
                      notify(`Added ${net} ${selectedScaleProduct.unit} = ₹${(net * selectedScaleProduct.sellingPrice).toFixed(2)}`);
                    }}
                    className="rounded-xl bg-[#C95B2B] px-2.5 py-1.5 text-xs font-bold text-white"
                  >
                    Add Net (F2)
                  </button>
                </div>
              </div>

              {/* Category Chips */}
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {categories.map((c) => (
                  <button
                    key={c}
                    onClick={() => setCatFilter(c)}
                    className={cn(
                      "shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold",
                      catFilter === c ? "bg-[#112329] text-white" : "border border-[#DFDBD2] bg-white text-[#4E626A]"
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>

              {/* Product Touch Grid */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {filteredProducts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      addToCart(p, p.isLooseItem ? Math.max(0.1, Number((scaleWeight - scaleTare).toFixed(3))) : 1)
                    }
                    className="flex flex-col justify-between rounded-2xl border border-[#DFDBD2] bg-white p-3 text-left transition hover:border-[#0E5A68] hover:shadow-sm active:scale-[0.98]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-1">
                        <span className="font-mono-num text-[10px] text-[#4E626A]">{p.sku}</span>
                        <span className="rounded bg-[#EBF2F3] px-1.5 py-0.5 font-mono-num text-[9px] font-bold text-[#0E5A68]">
                          GST {p.gstRate}%
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs font-bold text-[#112329]">{p.name}</p>
                    </div>
                    <div className="mt-2.5 flex items-end justify-between">
                      <span className="font-mono-num text-sm font-bold text-[#0E5A68]">
                        ₹{p.sellingPrice}
                        <span className="text-[10px] font-normal text-[#4E626A]">/{p.unit}</span>
                      </span>
                      <span
                        className={cn(
                          "text-[10px] font-semibold",
                          p.stockQty <= p.reorderLevel ? "text-[#C95B2B]" : "text-[#4E626A]"
                        )}
                      >
                        {p.isLooseItem ? "⚖ " : ""}{p.stockQty} left
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* RIGHT: Cart, Offers, Loyalty & Split Multi-Payment */}
            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-3xl border border-[#DFDBD2] bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between border-b border-[#F0EDE6] pb-3">
                  <h2 className="text-sm font-bold text-[#112329]">
                    Active Bill ({cart.length} lines)
                  </h2>
                  <div className="flex gap-1.5">
                    <button
                      onClick={holdCurrentBill}
                      disabled={cart.length === 0}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 disabled:opacity-40"
                    >
                      <PauseCircle className="h-3.5 w-3.5" />
                      Hold (F4)
                    </button>
                    <button
                      onClick={() => setShowHeld((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#EBF2F3] px-2.5 py-1 text-[11px] font-semibold text-[#0E5A68]"
                    >
                      <PlayCircle className="h-3.5 w-3.5" />
                      Held ({heldBills.length})
                    </button>
                  </div>
                </div>

                {showHeld && heldBills.length > 0 && (
                  <div className="mt-3 space-y-1.5 rounded-xl bg-[#F7F5F0] p-2.5">
                    {heldBills.map((hb) => (
                      <div key={hb.id} className="flex items-center justify-between text-xs">
                        <span className="font-semibold">{hb.label}</span>
                        <button onClick={() => resumeHeldBill(hb)} className="font-bold text-[#0E5A68] underline">
                          Resume
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Customer Phone Loyalty Lookup */}
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <input
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Loyalty Phone (10 digit)"
                    className="rounded-lg border border-[#DFDBD2] px-2.5 py-1.5 font-mono-num text-xs"
                  />
                  <input
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Customer Name"
                    className="rounded-lg border border-[#DFDBD2] px-2.5 py-1.5 text-xs"
                  />
                </div>
                {loyaltyBalance > 0 && (
                  <p className="mt-1.5 text-[11px] font-semibold text-[#C95B2B]">
                    Available Loyalty Points: {loyaltyBalance} pts (₹{loyaltyBalance} value)
                  </p>
                )}

                {/* Cart Items */}
                <div className="mt-3 max-h-60 divide-y divide-[#F0EDE6] overflow-y-auto">
                  {cart.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[#4E626A]">
                      Scan a barcode, tap an item, or press F2 to capture weight.
                    </p>
                  ) : (
                    cart.map((line) => (
                      <div key={line.productId} className="flex items-center justify-between gap-2 py-2 text-xs">
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-[#112329]">{line.name}</p>
                          <p className="font-mono-num text-[10px] text-[#4E626A]">
                            ₹{line.rate}/{line.unit} • GST {line.gstRate}%
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() =>
                              setCart((prev) =>
                                prev
                                  .map((l) =>
                                    l.productId === line.productId
                                      ? { ...l, qty: Number((l.qty - 1).toFixed(3)) }
                                      : l
                                  )
                                  .filter((l) => l.qty > 0)
                              )
                            }
                            className="rounded bg-[#F7F5F0] p-1"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-10 text-center font-mono-num font-bold">{line.qty}</span>
                          <button
                            onClick={() =>
                              setCart((prev) =>
                                prev.map((l) =>
                                  l.productId === line.productId
                                    ? { ...l, qty: Number((l.qty + 1).toFixed(3)) }
                                    : l
                                )
                              )
                            }
                            className="rounded bg-[#F7F5F0] p-1"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                          <span className="w-16 text-right font-mono-num font-bold">
                            ₹{(line.qty * line.rate).toFixed(2)}
                          </span>
                          <button
                            onClick={() => setCart((prev) => prev.filter((l) => l.productId !== line.productId))}
                            className="text-rose-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Totals */}
                <div className="mt-3 space-y-1 border-t border-[#EAE6DC] pt-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#4E626A]">Subtotal</span>
                    <span className="font-mono-num">₹{totals.subtotal.toFixed(2)}</span>
                  </div>
                  {totals.appliedOffers.map((o, i) => (
                    <div key={i} className="flex justify-between font-semibold text-emerald-700">
                      <span>{o}</span>
                    </div>
                  ))}
                  <div className="flex justify-between">
                    <span className="text-[#4E626A]">CGST + SGST (Incl.)</span>
                    <span className="font-mono-num">
                      ₹{totals.cgstTotal.toFixed(2)} + ₹{totals.sgstTotal.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-dashed border-[#DFDBD2] pt-2 text-lg font-bold text-[#112329]">
                    <span>Grand Total</span>
                    <span className="font-mono-num text-[#0E5A68]">₹{totals.grandTotal}</span>
                  </div>
                </div>

                {/* Split Multi-Payment Inputs */}
                <div className="mt-3 rounded-2xl bg-[#F7F5F0] p-3">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[#4E626A]">
                    Split Multi-Payment (Leave blank for exact Cash)
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <input type="number" min="0" placeholder="Cash ₹" value={payCash} onChange={(e) => setPayCash(e.target.value)} className="rounded-lg border border-[#DFDBD2] bg-white px-2 py-1.5 font-mono-num text-xs" />
                    <input type="number" min="0" placeholder="UPI ₹" value={payUpi} onChange={(e) => setPayUpi(e.target.value)} className="rounded-lg border border-[#DFDBD2] bg-white px-2 py-1.5 font-mono-num text-xs" />
                    <input type="number" min="0" placeholder="Card ₹" value={payCard} onChange={(e) => setPayCard(e.target.value)} className="rounded-lg border border-[#DFDBD2] bg-white px-2 py-1.5 font-mono-num text-xs" />
                    <input type="number" min="0" max={loyaltyBalance} placeholder="Pts" value={payLoyalty} onChange={(e) => setPayLoyalty(e.target.value)} className="rounded-lg border border-[#DFDBD2] bg-white px-2 py-1.5 font-mono-num text-xs" />
                  </div>
                  {paidEntered > 0 && (
                    <p className={cn("mt-1.5 font-mono-num text-[11px] font-bold", balanceOrChange >= 0 ? "text-emerald-700" : "text-rose-700")}>
                      {balanceOrChange >= 0 ? `Change to return: ₹${balanceOrChange.toFixed(2)}` : `Balance remaining: ₹${Math.abs(balanceOrChange).toFixed(2)}`}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  disabled={cart.length === 0}
                  onClick={completeSale}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0E5A68] py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#083A44] disabled:opacity-40"
                >
                  <CheckCircle2 className="h-4.5 w-4.5" />
                  Complete Bill &amp; Generate Invoice (F9)
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === "inventory" && (
          <InventoryTab products={products} batches={batches} authenticated={authenticated} onReload={() => loadPosData()} />
        )}
        {tab === "purchases" && (
          <PurchasesTab suppliers={suppliers} purchases={purchases} ledger={ledger} onReload={() => loadPosData()} />
        )}
        {tab === "loyalty" && (
          <LoyaltyOffersTab customers={customers} offers={offers} onReload={() => loadPosData()} />
        )}
        {tab === "reports" && <ReportsTab reports={reports} />}
        {tab === "outbox" && (
          <OutboxTab
            outbox={outbox}
            syncing={syncing}
            onSyncNow={() => syncSalesToServer(outbox.filter((o) => o.syncStatus === "pending" || o.syncStatus === "error"))}
            onResendDuplicate={(sale) => syncSalesToServer([sale])}
          />
        )}
      </div>

      {/* COMPLETED INVOICE MODAL (PDF, PRINT, WHATSAPP, SMS) */}
      {invoiceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="print-invoice-root relative w-full max-w-md rounded-2xl border border-[#DFDBD2] bg-white p-6 shadow-2xl">
            <button
              onClick={() => setInvoiceModal(null)}
              className="no-print absolute right-4 top-4 rounded-full p-1 hover:bg-[#F7F5F0]"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-[#0E5A68]">{tenant.name}</p>
              <h3 className="font-display text-2xl font-bold text-[#112329]">
                Tax Invoice #{invoiceModal.invoiceNumber}
              </h3>
              <p className="font-mono-num text-[11px] text-[#4E626A]">
                Key: {invoiceModal.clientSaleId}
              </p>
            </div>
            <div className="mt-4 divide-y divide-[#F0EDE6] border-y border-[#DFDBD2] py-2 text-xs">
              {invoiceModal.items.map((it, idx) => (
                <div key={idx} className="flex justify-between py-1">
                  <span>{it.name} × {it.qty} {it.unit}</span>
                  <span className="font-mono-num font-semibold">₹{it.lineTotal.toFixed(2)}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 space-y-1 text-xs">
              <div className="flex justify-between"><span>CGST + SGST</span><span className="font-mono-num">₹{(invoiceModal.cgstTotal + invoiceModal.sgstTotal).toFixed(2)}</span></div>
              <div className="flex justify-between text-base font-bold"><span>Grand Total</span><span className="font-mono-num text-[#0E5A68]">₹{invoiceModal.grandTotal}</span></div>
              <p className="text-[11px] text-[#4E626A]">
                Paid via: {invoiceModal.payments.map((p) => `${p.method.toUpperCase()} ₹${p.amount}`).join(" + ")}
              </p>
            </div>
            <div className="no-print mt-5 grid grid-cols-2 gap-2">
              <button
                onClick={() => downloadPosPdfInvoice(invoiceModal, tenant)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0E5A68] py-2.5 text-xs font-semibold text-white"
              >
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#112329] py-2.5 text-xs font-semibold text-white"
              >
                <Printer className="h-3.5 w-3.5" />
                Print Receipt
              </button>
              <a
                href={`https://wa.me/${(invoiceModal.customerPhone || "").replace(/\D/g, "")}?text=${encodeURIComponent(buildPosShareMessage(invoiceModal, tenant.name))}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp Bill
              </a>
              <a
                href={`sms:${invoiceModal.customerPhone || ""}?body=${encodeURIComponent(buildPosShareMessage(invoiceModal, tenant.name))}`}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C95B2B] py-2.5 text-xs font-semibold text-white"
              >
                <Smartphone className="h-3.5 w-3.5" />
                SMS Receipt
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
