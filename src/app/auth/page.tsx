"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck, Lock, LogOut, Store, Briefcase, CheckCircle2, AlertTriangle, Calculator, Megaphone, Mail, Plus, Package } from "lucide-react";
import { ALLOWED_EMAIL_DOMAINS, PHOTO_FALLBACK_EMAIL, isWhitelistedEmail } from "@/lib/constants";
import type { PosAccessResult } from "@/lib/pos/access";
import { AdInquiryModal } from "@/components/shared/AdInquiryModal";
import { useAppStore } from "@/store/useAppStore";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatShortDate } from "@/lib/utils";

export default function AuthPage() {
  const { user, settings, refreshAuth, setUser } = useAppStore();
  const [tab, setTab] = useState<"login" | "register">("login");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [bizAccess, setBizAccess] = useState<PosAccessResult | null>(null);
  const [newProductsText, setNewProductsText] = useState("");
  const [adModal, setAdModal] = useState<{ open: boolean; id: string; name: string; slug: string }>({
    open: false,
    id: "",
    name: "",
    slug: "",
  });

  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [regForm, setRegForm] = useState({
    fullName: "",
    email: "",
    password: "",
    phone: "",
    ward: "Chaliyam",
    bio: "",
    requestBusinessOwner: false,
    businessName: "",
  });

  const [bizNote, setBizNote] = useState("");
  const [freeForm, setFreeForm] = useState({
    title: "",
    category: "Digital & Design",
    description: "",
    rateText: "Direct Quote",
    contactPhone: "",
  });
  const [acctMsg, setAcctMsg] = useState<string | null>(null);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  const loadMyBusiness = React.useCallback(async () => {
    const res = await fetch("/api/directory/my-business", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setBizAccess(d.access || null);
    }
  }, []);

  useEffect(() => {
    if (user) {
      loadMyBusiness();
    } else {
      setBizAccess(null);
    }
  }, [user, loadMyBusiness]);

  const emailDomainOk = !regForm.email || isWhitelistedEmail(regForm.email);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(loginForm),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || "Sign in failed.");
      else {
        await refreshAuth();
        setNotice("Signed in successfully.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);
    if (!isWhitelistedEmail(regForm.email)) {
      setError("Please use one of the 25 whitelisted email domains listed below.");
      setLoading(false);
      return;
    }
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(regForm),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || "Registration failed.");
      else {
        setNotice(data.message);
        setRegForm({
          fullName: "",
          email: "",
          password: "",
          phone: "",
          ward: "Chaliyam",
          bio: "",
          requestBusinessOwner: false,
          businessName: "",
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setNotice("Signed out cleanly.");
  };

  const handleBizConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/account", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "request_business", note: bizNote }),
    });
    const data = await res.json();
    setAcctMsg(data.message || data.error);
    refreshAuth();
  };

  const handleFreelanceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/account", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "submit_freelance", ...freeForm }),
    });
    const data = await res.json();
    setAcctMsg(data.message || data.error);
  };

  const handleAddMyProducts = async (e: React.FormEvent) => {
    e.preventDefault();
    const firstListing = bizAccess?.listings?.[0];
    if (!firstListing) return;
    const res = await fetch("/api/directory/my-business", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listingId: firstListing.id, productsText: newProductsText }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAcctMsg(data.error || "Could not add products.");
    } else {
      setNewProductsText("");
      setBizAccess(data.access || null);
      setAcctMsg(`Added products to ${firstListing.name}${data.syncedToPos ? ` (${data.syncedToPos} synced to POS)` : ""}.`);
    }
  };

  if (user) {
    const isAdmin = user.role === "SUPER_ADMIN" || user.role === "ADMIN";
    const isPos = Boolean(bizAccess?.allowed);
    const primaryListing = bizAccess?.listings?.[0] || null;
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <div className="rounded-3xl border border-[#DFDBD2] bg-white p-6 shadow-xs sm:p-8">
          <div className="flex flex-col gap-4 border-b border-[#EAE6DC] pb-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={user.status} />
                <StatusBadge status="verified" label={user.role.replace(/_/g, " ")} />
              </div>
              <h1 className="font-display mt-2 text-3xl font-bold text-[#112329]">{user.fullName}</h1>
              <p className="font-mono-num text-xs text-[#4E626A]">{user.email}</p>
              {user.trialEndsAt && (
                <p className="mt-1 text-xs text-[#0E5A68]">
                  7-Day Trial active until {formatShortDate(user.trialEndsAt)}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {isPos && (
                <Link href="/pos" className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E5A68] px-4 py-2 text-xs font-semibold text-white">
                  <Calculator className="h-4 w-4" />
                  Open POS Terminal
                </Link>
              )}
              {isAdmin && (
                <Link href="/admin" className="inline-flex items-center gap-1.5 rounded-xl bg-[#C95B2B] px-4 py-2 text-xs font-semibold text-white">
                  <ShieldCheck className="h-4 w-4" />
                  Super Admin Panel
                </Link>
              )}
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFDBD2] bg-white px-4 py-2 text-xs font-semibold text-[#112329] hover:bg-[#F7F5F0]"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          </div>

          {acctMsg && (
            <div className="mt-5 rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-900">
              {acctMsg}
            </div>
          )}

          {/* Business Page, Products & Ad Inquiry Section */}
          <div className="mt-6 rounded-2xl border border-[#0E5A68]/20 bg-[#EBF2F3]/50 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#112329]">
                  <Package className="h-4 w-4 text-[#0E5A68]" />
                  My Shop Page, Products &amp; POS Eligibility
                </h2>
                <p className="mt-0.5 text-xs text-[#4E626A]">
                  {isAdmin
                    ? "Super Admin has access to POS terminals across all Chaliyam businesses."
                    : isPos
                      ? "Your shop page and products are active — your Offline POS terminal is unlocked."
                      : "POS terminal unlocks after your Business role is approved, you create a shop page, and add your products."}
                </p>
              </div>
              {primaryListing && (
                <button
                  type="button"
                  onClick={() =>
                    setAdModal({
                      open: true,
                      id: primaryListing.id,
                      name: primaryListing.name,
                      slug: primaryListing.slug,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#C95B2B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#A9491F]"
                >
                  <Megaphone className="h-3.5 w-3.5" />
                  <Mail className="h-3.5 w-3.5" />
                  Email Admin to Place Shop Ad
                </button>
              )}
            </div>

            {primaryListing ? (
              <div className="mt-4 space-y-3 rounded-xl bg-white p-4 ring-1 ring-[#DFDBD2]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <Link
                      href={`/directory/${primaryListing.slug}`}
                      className="text-sm font-bold text-[#0E5A68] hover:underline"
                    >
                      {primaryListing.name}
                    </Link>
                    <p className="text-[11px] text-[#4E626A]">
                      {primaryListing.category} • Status: {primaryListing.status} • {primaryListing.products.length} page item(s)
                    </p>
                  </div>
                  <Link
                    href={`/directory/${primaryListing.slug}`}
                    className="rounded-lg bg-[#F7F5F0] px-3 py-1.5 text-xs font-semibold text-[#112329]"
                  >
                    View Shop Page &amp; Ad Spot →
                  </Link>
                </div>

                {primaryListing.products.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {primaryListing.products.map((prod) => (
                      <span
                        key={prod}
                        className="rounded-lg bg-[#F7F5F0] px-2.5 py-1 text-[11px] font-medium text-[#112329]"
                      >
                        {prod}
                      </span>
                    ))}
                  </div>
                )}

                <form onSubmit={handleAddMyProducts} className="flex flex-col gap-2 sm:flex-row">
                  <input
                    required
                    value={newProductsText}
                    onChange={(e) => setNewProductsText(e.target.value)}
                    placeholder="Add products/items (comma-separated, e.g. Rice, Coconut Oil, Biscuits)"
                    className="flex-1 rounded-xl border border-[#DFDBD2] px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#0E5A68] px-4 py-2 text-xs font-semibold text-white hover:bg-[#083A44]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Products
                  </button>
                </form>
              </div>
            ) : (
              !isAdmin && (
                <div className="mt-3">
                  <Link
                    href="/directory"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E5A68] px-4 py-2 text-xs font-semibold text-white"
                  >
                    <Store className="h-3.5 w-3.5" />
                    Create Your Shop Page in Directory →
                  </Link>
                </div>
              )
            )}
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* Business Conversion Request */}
            <form onSubmit={handleBizConvert} className="rounded-2xl border border-[#EAE6DC] bg-[#F7F5F0] p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#112329]">
                <Store className="h-4 w-4 text-[#0E5A68]" />
                Convert to Business / Shop Owner
              </div>
              <p className="mt-1 text-xs text-[#4E626A]">
                Requires explicit Admin approval. Admin retains full override control to edit or revert role at any time.
              </p>
              <p className="mt-2 text-xs">
                Current request status:{" "}
                <strong className="text-[#0E5A68]">{user.businessRequestStatus || "none"}</strong>
              </p>
              <input
                required
                placeholder="Shop name & reason for conversion"
                value={bizNote}
                onChange={(e) => setBizNote(e.target.value)}
                className="mt-3 w-full rounded-xl border border-[#DFDBD2] bg-white px-3 py-2 text-sm"
              />
              <button type="submit" className="mt-3 rounded-xl bg-[#0E5A68] px-4 py-2 text-xs font-semibold text-white">
                Request Business Role
              </button>
            </form>

            {/* Freelance Service Showcase */}
            <form onSubmit={handleFreelanceSubmit} className="rounded-2xl border border-[#EAE6DC] bg-[#F7F5F0] p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#112329]">
                <Briefcase className="h-4 w-4 text-[#C95B2B]" />
                Showcase Freelance Work
              </div>
              <p className="mt-1 text-xs text-[#4E626A]">
                Displayed on the People &amp; Freelancers grid after Admin approval.
              </p>
              <div className="mt-3 space-y-2">
                <input required placeholder="Service title" value={freeForm.title} onChange={(e) => setFreeForm({ ...freeForm, title: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] bg-white px-3 py-2 text-xs" />
                <input required placeholder="Category (e.g. Repairs, Design)" value={freeForm.category} onChange={(e) => setFreeForm({ ...freeForm, category: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] bg-white px-3 py-2 text-xs" />
                <textarea required rows={2} placeholder="Brief description" value={freeForm.description} onChange={(e) => setFreeForm({ ...freeForm, description: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] bg-white px-3 py-2 text-xs" />
                <input required placeholder="Contact phone" value={freeForm.contactPhone} onChange={(e) => setFreeForm({ ...freeForm, contactPhone: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] bg-white px-3 py-2 text-xs" />
              </div>
              <button type="submit" className="mt-3 rounded-xl bg-[#C95B2B] px-4 py-2 text-xs font-semibold text-white">
                Submit Service for Review
              </button>
            </form>
          </div>
        </div>

        <AdInquiryModal
          open={adModal.open}
          onClose={() => setAdModal((p) => ({ ...p, open: false }))}
          listingId={adModal.id}
          listingName={adModal.name}
          listingSlug={adModal.slug}
          inquiryEmail={settings?.adInquiryEmail || PHOTO_FALLBACK_EMAIL}
          rateCardText={settings?.adRateCardText}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="rounded-3xl border border-[#DFDBD2] bg-white p-6 shadow-xs sm:p-8 lg:col-span-7">
          <div className="inline-flex rounded-xl bg-[#F7F5F0] p-1">
            <button
              onClick={() => { setTab("login"); setError(null); }}
              className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${tab === "login" ? "bg-[#0E5A68] text-white" : "text-[#4E626A]"}`}
            >
              Sign In
            </button>
            <button
              onClick={() => { setTab("register"); setError(null); }}
              className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${tab === "register" ? "bg-[#0E5A68] text-white" : "text-[#4E626A]"}`}
            >
              Register Account
            </button>
          </div>

          <h1 className="font-display mt-5 text-3xl font-bold text-[#112329]">
            {tab === "login" ? "Welcome back to Chaliyam" : "Join Chaliyam Digital Hub"}
          </h1>
          <p className="mt-1 text-xs text-[#4E626A]">
            No OTP login — accounts are manually verified and approved by Chaliyam Admins via the Control Panel.
          </p>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-900 ring-1 ring-rose-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </div>
          )}
          {notice && (
            <div className="mt-4 flex items-start gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-900 ring-1 ring-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              {notice}
            </div>
          )}

          {tab === "login" ? (
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <label className="block text-xs font-semibold text-[#112329]">
                Email Address
                <input
                  required
                  type="email"
                  value={loginForm.email}
                  onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                  placeholder="you@gmail.com"
                  className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3.5 py-2.5 text-sm focus:border-[#0E5A68] focus:outline-none"
                />
              </label>
              <label className="block text-xs font-semibold text-[#112329]">
                Password
                <input
                  required
                  type="password"
                  value={loginForm.password}
                  onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3.5 py-2.5 text-sm focus:border-[#0E5A68] focus:outline-none"
                />
              </label>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-[#0E5A68] py-3 text-sm font-semibold text-white transition hover:bg-[#083A44] disabled:opacity-60"
              >
                {loading ? "Verifying..." : "Sign In"}
              </button>
              <div className="rounded-2xl bg-[#F7F5F0] p-3.5 text-[11px] text-[#4E626A]">
                <p className="font-semibold text-[#112329]">Local Bootstrap Credentials (dev preview):</p>
                <p className="mt-1 font-mono-num">Admin: intobusyness@gmail.com / ChangeMe@Chaliyam2026</p>
                <p className="font-mono-num">POS Manager: manager.beevis@gmail.com / Chaliyam@POS2026</p>
              </div>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="mt-6 space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input required placeholder="Full Name *" value={regForm.fullName} onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })} className="rounded-xl border border-[#DFDBD2] px-3.5 py-2.5 text-sm" />
                <input placeholder="Phone (+91 ...)" value={regForm.phone} onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })} className="rounded-xl border border-[#DFDBD2] px-3.5 py-2.5 text-sm" />
              </div>
              <div>
                <input
                  required
                  type="email"
                  placeholder="Email (25 whitelisted domains ONLY) *"
                  value={regForm.email}
                  onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none ${emailDomainOk ? "border-[#DFDBD2] focus:border-[#0E5A68]" : "border-rose-400 bg-rose-50/40"}`}
                />
                {!emailDomainOk && (
                  <p className="mt-1 text-[11px] font-semibold text-rose-700">
                    Domain not whitelisted. Choose one of the 25 permitted providers shown right.
                  </p>
                )}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input required minLength={8} type="password" placeholder="Password (min 8 chars) *" value={regForm.password} onChange={(e) => setRegForm({ ...regForm, password: e.target.value })} className="rounded-xl border border-[#DFDBD2] px-3.5 py-2.5 text-sm" />
                <input placeholder="Ward / Area (e.g. Yaaram)" value={regForm.ward} onChange={(e) => setRegForm({ ...regForm, ward: e.target.value })} className="rounded-xl border border-[#DFDBD2] px-3.5 py-2.5 text-sm" />
              </div>
              <label className="flex items-start gap-2 rounded-xl bg-[#F7F5F0] p-3 text-xs text-[#112329]">
                <input
                  type="checkbox"
                  checked={regForm.requestBusinessOwner}
                  onChange={(e) => setRegForm({ ...regForm, requestBusinessOwner: e.target.checked })}
                  className="mt-0.5"
                />
                <span>Request Business / Shop Owner conversion (includes 7-day free POS trial upon Admin approval)</span>
              </label>
              {regForm.requestBusinessOwner && (
                <input
                  placeholder="Shop / Business Name"
                  value={regForm.businessName}
                  onChange={(e) => setRegForm({ ...regForm, businessName: e.target.value })}
                  className="w-full rounded-xl border border-[#DFDBD2] px-3.5 py-2.5 text-sm"
                />
              )}
              <button
                type="submit"
                disabled={loading || !emailDomainOk}
                className="w-full rounded-xl bg-[#0E5A68] py-3 text-sm font-semibold text-white transition hover:bg-[#083A44] disabled:opacity-60"
              >
                {loading ? "Submitting..." : "Register for Manual Admin Approval"}
              </button>
            </form>
          )}
        </div>

        <aside className="space-y-4 lg:col-span-5">
          <div className="rounded-3xl border border-[#DFDBD2] bg-white p-6">
            <div className="flex items-center gap-2 text-sm font-bold text-[#112329]">
              <Lock className="h-4 w-4 text-[#0E5A68]" />
              25 Strictly Whitelisted Email Domains
            </div>
            <p className="mt-1.5 text-xs text-[#4E626A]">
              Only accounts from these verified providers can register. Disposable or unlisted corporate domains are blocked at both UI and API layers.
            </p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {ALLOWED_EMAIL_DOMAINS.map((d) => (
                <span
                  key={d}
                  className="rounded-md bg-[#F7F5F0] px-2 py-1 font-mono-num text-[11px] font-medium text-[#0E5A68] ring-1 ring-[#EAE6DC]"
                >
                  {d}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-[#0E5A68]/20 bg-[#EBF2F3] p-5 text-xs leading-relaxed text-[#083A44]">
            <p className="font-bold">Zero-OTP Security Policy</p>
            <p className="mt-1">
              Passwords are stored using salted <code className="font-mono-num">scrypt</code> hashes, sessions use signed HttpOnly JWT cookies, and every registration passes through manual Admin verification. Unapproved accounts auto-delete after the configured timeout.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
