"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Circle,
  Lock,
  Plus,
  ShieldCheck,
  Store,
  Package,
  ArrowRight,
} from "lucide-react";
import type { PosAccessResult } from "@/lib/pos/access";

export function PosAccessGate({ access }: { access: PosAccessResult }) {
  const router = useRouter();
  const [productsText, setProductsText] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const isSignedIn = access.reason !== "UNAUTHENTICATED";
  const isApprovedBusiness =
    isSignedIn &&
    access.reason !== "ACCOUNT_PENDING" &&
    access.reason !== "NOT_BUSINESS_USER";
  const hasPage = access.listings.length > 0;
  const hasProducts = access.pageProductCount > 0 || access.posProductCount > 0;

  const handleQuickAddProducts = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!access.listings[0]) return;
    setSaving(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch("/api/directory/my-business", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listingId: access.listings[0].id,
          productsText,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Could not add products.");
      } else {
        setMsg("Products added! Unlocking your store POS terminal...");
        router.refresh();
      }
    } catch {
      setErr("Network error adding products.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
      <div className="rounded-3xl border border-[#DFDBD2] bg-white p-7 shadow-sm sm:p-9">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FDF2EC] text-[#C95B2B]">
          <Lock className="h-7 w-7" />
        </div>
        <h1 className="font-display mt-4 text-center text-3xl font-bold text-[#112329]">
          Business POS Access Required
        </h1>
        <p className="mt-2 text-center text-sm text-[#4E626A]">{access.message}</p>

        {/* Requirements Checklist */}
        <div className="mt-6 space-y-2.5 rounded-2xl border border-[#EAE6DC] bg-[#FAF9F6] p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#0E5A68]">
            Eligibility Checklist
          </p>
          <div className="flex items-center gap-2.5 text-xs font-semibold text-[#112329]">
            {isApprovedBusiness ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <Circle className="h-4 w-4 shrink-0 text-[#8FA0A6]" />
            )}
            <span>
              1. Signed in with an approved Business account (or Super Admin)
              {access.userEmail ? ` — Signed in as ${access.userEmail}` : ""}
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-xs font-semibold text-[#112329]">
            {hasPage ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <Circle className="h-4 w-4 shrink-0 text-[#8FA0A6]" />
            )}
            <span>
              2. Created your shop / business page in the Chaliyam Directory
              {hasPage ? ` (${access.listings[0].name})` : ""}
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-xs font-semibold text-[#112329]">
            {hasProducts ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <Circle className="h-4 w-4 shrink-0 text-[#8FA0A6]" />
            )}
            <span>
              3. Added products or items to your shop page / catalog
            </span>
          </div>
        </div>

        {/* Inline Product Addition when Business User has a page but 0 products */}
        {access.reason === "NO_PRODUCTS" && access.listings[0] && (
          <form
            onSubmit={handleQuickAddProducts}
            className="mt-5 space-y-3 rounded-2xl border border-[#0E5A68]/25 bg-[#EBF2F3]/60 p-4"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-[#083A44]">
              <Package className="h-4 w-4 text-[#0E5A68]" />
              Add Products to &ldquo;{access.listings[0].name}&rdquo; to Unlock POS
            </div>
            {err && <p className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs text-rose-800">{err}</p>}
            {msg && <p className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs text-emerald-800">{msg}</p>}
            <input
              required
              value={productsText}
              onChange={(e) => setProductsText(e.target.value)}
              placeholder="Enter products/items separated by commas (e.g. Matta Rice, Coconut Oil, Fresh Bread)"
              className="w-full rounded-xl border border-[#DFDBD2] bg-white px-3 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E5A68] px-4 py-2 text-xs font-semibold text-white hover:bg-[#083A44]"
            >
              <Plus className="h-3.5 w-3.5" />
              {saving ? "Saving & Unlocking..." : "Save Products & Unlock POS"}
            </button>
          </form>
        )}

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {!isSignedIn && (
            <Link
              href="/auth"
              className="inline-flex items-center gap-2 rounded-xl bg-[#0E5A68] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#083A44]"
            >
              <ShieldCheck className="h-4 w-4" />
              Sign In to Your Business or Admin Account
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
          {isSignedIn && !isApprovedBusiness && (
            <Link
              href="/auth"
              className="inline-flex items-center gap-2 rounded-xl bg-[#0E5A68] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#083A44]"
            >
              <ShieldCheck className="h-4 w-4" />
              Request Business Role in Account
            </Link>
          )}
          {isSignedIn && !hasPage && (
            <Link
              href="/directory"
              className="inline-flex items-center gap-2 rounded-xl bg-[#C95B2B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#A9491F]"
            >
              <Store className="h-4 w-4" />
              Create Business Page in Directory
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
