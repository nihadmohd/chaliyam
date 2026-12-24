"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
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
  ShieldCheck,
  Check,
  X,
  Trash2,
  Download,
  Database,
  RefreshCw,
  ToggleLeft,
  ToggleRight,
  Users,
  Plus,
  Sparkles,
  Lock,
  Mail,
  Images,
  Megaphone,
  Calculator,
  ArrowRight,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn, formatInr, formatShortDate } from "@/lib/utils";
import { useAppStore } from "@/store/useAppStore";
import { AdminMediaManager } from "./AdminMediaManager";
import { AdminAdsManager } from "./AdminAdsManager";

interface AdminOverviewData {
  settings: {
    freePlatformOverride: boolean;
    announcementEnabled: boolean;
    announcementText: string;
    announcementTone: string;
    photoFallbackEmail: string;
    autoDeleteUnapprovedDays: number;
    defaultTrialDays: number;
    platformFeePercent: number;
    seoTitle: string;
    seoDescription: string;
    napAddress: string;
    napPhone: string;
    napEmail: string;
    adInquiryEmail: string;
    adRateCardText: string;
    showEmptyAdSlots: boolean;
  };
  plans: Array<{
    id: string;
    name: string;
    description: string;
    priceInr: number;
    billingCycle: string;
    features: string[];
    isActive: boolean;
    isDefaultTrial: boolean;
    trialDays: number;
  }>;
  metrics: {
    totalUsers: number;
    pendingUsers: number;
    businessRequests: number;
    approvedDirectory: number;
    approvedMarketplace: number;
    approvedJobs: number;
    approvedRentals: number;
    approvedTransport: number;
    approvedTourism: number;
    approvedCommunities: number;
    totalPosBills: number;
    totalPosGmv: number;
    totalPosGst: number;
    activeShopAds?: number;
    totalAdRevenueInr?: number;
    pendingAdInquiries?: number;
    expiredUnapproved: number;
    totalPendingModeration: number;
  };
  charts: {
    directoryByCategory: Array<{ category: string; count: number }>;
    dailyBilling: Array<{ date: string; revenue: number; gst: number; bills: number }>;
  };
  users: Array<{
    id: string;
    email: string;
    fullName: string;
    role: string;
    status: string;
    businessRequestStatus: string;
    businessRequestNote: string | null;
    isProminent: boolean;
    prominentTitle: string | null;
    tenantId: string | null;
    createdAt: string;
  }>;
  queues: Record<string, Array<Record<string, unknown>>>;
  photoRequests: Array<{
    id: string;
    refCode: string;
    entityType: string;
    entityName: string;
    subjectLine: string;
    targetEmail: string;
    status: string;
  }>;
  auditLogs: Array<{
    id: string;
    actorEmail: string;
    action: string;
    targetType: string;
    targetId: string | null;
    createdAt: string;
  }>;
  tenants: Array<{ id: string; name: string; slug: string; gstin: string | null }>;
  allDirectoryBusinesses?: Array<{
    id: string;
    slug: string;
    name: string;
    category: string;
    tenantId: string | null;
  }>;
}

type AdminTab = "analytics" | "moderation" | "media" | "ads" | "plans" | "settings" | "backup";

export function AdminDashboard() {
  const { refreshAuth } = useAppStore();
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [tab, setTab] = useState<AdminTab>("analytics");
  const [toast, setToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [newPlan, setNewPlan] = useState({
    name: "",
    description: "",
    priceInr: 299,
    billingCycle: "monthly" as "monthly" | "yearly" | "free" | "one_time",
    trialDays: 7,
    featuresText: "Directory listing, Offline POS, WhatsApp invoicing",
  });
  const [settingsDraft, setSettingsDraft] = useState<AdminOverviewData["settings"] | null>(null);
  const [posTarget, setPosTarget] = useState<string>("tenant:tenant_beevis");

  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 3200);
  };

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (!res.ok) {
        setErrorStatus(res.status);
        setData(null);
      } else {
        const json = (await res.json()) as AdminOverviewData;
        setData(json);
        setSettingsDraft(json.settings);
        setErrorStatus(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const moderate = async (payload: Record<string, unknown>, successMsg: string) => {
    const res = await fetch("/api/admin/moderate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      notify(successMsg);
      loadOverview();
    } else {
      const err = await res.json();
      notify(err.error || "Action failed.");
    }
  };

  const toggleFreePlatform = async () => {
    if (!data) return;
    const next = !data.settings.freePlatformOverride;
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ freePlatformOverride: next }),
    });
    if (res.ok) {
      notify(next ? "Platform is now 100% FREE across all plans!" : "Standard plan pricing restored.");
      await loadOverview();
      refreshAuth();
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsDraft) return;
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settingsDraft),
    });
    if (res.ok) {
      notify("Global settings saved & published!");
      await loadOverview();
      refreshAuth();
    }
  };

  const createPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/plans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newPlan.name,
        description: newPlan.description,
        priceInr: Number(newPlan.priceInr),
        billingCycle: newPlan.billingCycle,
        trialDays: Number(newPlan.trialDays),
        features: newPlan.featuresText.split(",").map((s) => s.trim()).filter(Boolean),
      }),
    });
    if (res.ok) {
      notify("Subscription plan created!");
      setNewPlan({ name: "", description: "", priceInr: 299, billingCycle: "monthly", trialDays: 7, featuresText: "" });
      loadOverview();
    }
  };

  const patchPlan = async (payload: Record<string, unknown>) => {
    const res = await fetch("/api/admin/plans", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      notify("Plan updated.");
      loadOverview();
    }
  };

  const deletePlan = async (id: string) => {
    const res = await fetch(`/api/admin/plans?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      notify("Plan removed.");
      loadOverview();
    }
  };

  const purgeExpired = async () => {
    const res = await fetch("/api/admin/purge-expired", { method: "POST" });
    const j = await res.json();
    if (res.ok) {
      notify(`Purged ${j.deleted.total} expired unapproved records.`);
      loadOverview();
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-[#4E626A]">
        Loading Super Admin Control Panel...
      </div>
    );
  }

  if (errorStatus === 401 || errorStatus === 403 || !data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="rounded-3xl border border-[#DFDBD2] bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FDF2EC] text-[#C95B2B]">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="font-display mt-4 text-3xl font-bold text-[#112329]">
            Super Admin Access Required
          </h1>
          <p className="mt-2 text-sm text-[#4E626A]">
            Sign in with your Super Admin or Admin account to govern Chaliyam approvals,
            subscriptions, free-platform toggle, global settings, analytics, and database backups.
          </p>
          <div className="mt-5 rounded-xl bg-[#F7F5F0] p-3 font-mono-num text-xs text-[#4E626A]">
            Bootstrap dev admin: intobusyness@gmail.com / ChangeMe@Chaliyam2026
          </div>
          <Link
            href="/auth"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#0E5A68] px-6 py-3 text-sm font-semibold text-white hover:bg-[#083A44]"
          >
            Go to Sign In →
          </Link>
        </div>
      </div>
    );
  }

  const queueEntries = [
    { key: "directory", label: "Directory Pages", items: data.queues.directory || [] },
    { key: "marketplace", label: "Marketplace Items", items: data.queues.marketplace || [] },
    { key: "job", label: "Job Postings", items: data.queues.jobs || [] },
    { key: "rental", label: "Rentals & Drivers", items: data.queues.rentals || [] },
    { key: "transport", label: "Transport Edits", items: data.queues.transport || [] },
    { key: "tourism", label: "Tourism Spots", items: data.queues.tourism || [] },
    { key: "community", label: "Communities", items: data.queues.communities || [] },
    { key: "freelance", label: "Freelance Services", items: data.queues.freelance || [] },
  ];

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-3xl border border-[#0E5A68]/20 bg-[#082A33] p-6 text-white shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-[#7FD1C8]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Absolute Governance • Super Admin Control Panel
          </span>
          <h1 className="font-display mt-2 text-3xl font-bold">Chaliyam Command Center</h1>
          <p className="mt-1 text-xs text-[#C7D8DC]">
            Moderate registrations &amp; content, override roles, toggle 100% Free Mode, configure SEO, and export full JSON/CSV/SQL backups.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={toggleFreePlatform}
            className={cn(
              "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold shadow-sm transition",
              data.settings.freePlatformOverride
                ? "bg-emerald-500 text-white"
                : "bg-white text-[#082A33] hover:bg-[#EBF2F3]"
            )}
          >
            <Sparkles className="h-4 w-4" />
            {data.settings.freePlatformOverride
              ? "100% FREE MODE: ON (Click to disable)"
              : "1-Click Make Platform 100% FREE"}
          </button>
          <button
            onClick={loadOverview}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 px-3.5 py-2.5 text-xs font-semibold hover:bg-white/10"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
        {[
          { id: "analytics", label: "Analytics & Overview" },
          { id: "moderation", label: `Moderation & Users (${data.metrics.totalPendingModeration})` },
          { id: "media", label: "Images, Media & Icons", icon: "media" },
          { id: "ads", label: `Shop Ads & Revenue (${data.metrics.pendingAdInquiries || 0})`, icon: "ads" },
          { id: "plans", label: "Subscriptions & Free Toggle" },
          { id: "settings", label: "Global Settings & SEO" },
          { id: "backup", label: "Backups (JSON/CSV/SQL) & Logs" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as AdminTab)}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition",
              tab === t.id ? "bg-[#0E5A68] text-white" : "border border-[#DFDBD2] bg-white text-[#4E626A]"
            )}
          >
            {t.icon === "media" && <Images className="h-3.5 w-3.5" />}
            {t.icon === "ads" && <Megaphone className="h-3.5 w-3.5" />}
            {t.label}
          </button>
        ))}
      </div>

      {toast && (
        <div className="mt-4 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white">
          {toast}
        </div>
      )}

      {/* TAB 1: ANALYTICS */}
      {tab === "analytics" && (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            {[
              { label: "Directory Live", val: data.metrics.approvedDirectory },
              { label: "Registered Users", val: data.metrics.totalUsers },
              { label: "Pending Approvals", val: data.metrics.totalPendingModeration, alert: true },
              { label: "POS GMV", val: formatInr(data.metrics.totalPosGmv) },
              { label: "Active Shop Ads", val: data.metrics.activeShopAds || 0 },
              { label: "Ad Revenue", val: formatInr(data.metrics.totalAdRevenueInr || 0) },
            ].map((k) => (
              <div key={k.label} className={cn("rounded-2xl border bg-white p-4", k.alert && data.metrics.totalPendingModeration > 0 ? "border-amber-300 bg-amber-50/40" : "border-[#DFDBD2]")}>
                <p className="text-[11px] font-medium text-[#4E626A]">{k.label}</p>
                <p className="mt-1 font-mono-num text-2xl font-bold text-[#112329]">{k.val}</p>
              </div>
            ))}
          </div>

          {/* Super Admin All-Business POS Terminal Launcher */}
          <div className="flex flex-col gap-4 rounded-2xl border border-[#0E5A68]/25 bg-gradient-to-r from-[#EBF2F3] to-white p-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0E5A68]">
                <Calculator className="h-4 w-4" />
                Super Admin All-Business POS Access
              </span>
              <h2 className="mt-1 text-base font-bold text-[#112329]">
                Open POS Terminal for Any Business in Chaliyam
              </h2>
              <p className="text-xs text-[#4E626A]">
                Public guests and non-eligible users are blocked from POS. Only you (Super Admin) and business owners with a created page + added products can access POS terminals.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={posTarget}
                onChange={(e) => setPosTarget(e.target.value)}
                aria-label="Choose business to open POS"
                className="max-w-xs rounded-xl border border-[#DFDBD2] bg-white px-3 py-2 text-xs font-semibold text-[#112329]"
              >
                <optgroup label="Active POS Tenants">
                  {data.tenants.map((t) => (
                    <option key={t.id} value={`tenant:${t.id}`}>
                      {t.name}
                    </option>
                  ))}
                </optgroup>
                {(data.allDirectoryBusinesses || []).length > 0 && (
                  <optgroup label="All Directory Businesses">
                    {(data.allDirectoryBusinesses || []).map((b) => (
                      <option
                        key={b.id}
                        value={b.tenantId ? `tenant:${b.tenantId}` : `dir:${b.id}`}
                      >
                        {b.name} ({b.category})
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
              <Link
                href={
                  posTarget.startsWith("dir:")
                    ? `/pos?directoryId=${encodeURIComponent(posTarget.slice(4))}`
                    : `/pos?tenantId=${encodeURIComponent(posTarget.slice(7))}`
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E5A68] px-4 py-2 text-xs font-semibold text-white hover:bg-[#083A44]"
              >
                Open POS Terminal
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#DFDBD2] bg-white p-5">
              <h2 className="text-sm font-bold text-[#112329]">Directory Coverage by Category</h2>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.directoryByCategory} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#EAE6DC" />
                    <XAxis type="number" tick={{ fontSize: 10 }} />
                    <YAxis type="category" dataKey="category" width={135} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#0E5A68" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-[#DFDBD2] bg-white p-5">
              <h2 className="text-sm font-bold text-[#112329]">Daily POS Billing Revenue &amp; GST</h2>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.dailyBilling}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EAE6DC" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar dataKey="revenue" fill="#0E5A68" radius={[6, 6, 0, 0]} name="Revenue (₹)" />
                    <Bar dataKey="gst" fill="#C95B2B" radius={[6, 6, 0, 0]} name="GST (₹)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MODERATION & USERS */}
      {tab === "moderation" && (
        <div className="mt-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DFDBD2] bg-white p-4">
            <div>
              <h2 className="text-sm font-bold text-[#112329]">Auto-Delete Expired Unapproved Records</h2>
              <p className="text-xs text-[#4E626A]">
                Unapproved timeout is currently {data.settings.autoDeleteUnapprovedDays} days ({data.metrics.expiredUnapproved} currently past deadline).
              </p>
            </div>
            <button onClick={purgeExpired} className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white">
              <Trash2 className="h-3.5 w-3.5" />
              Purge Expired Pending
            </button>
          </div>

          {/* Users & Role Override Table */}
          <div className="overflow-x-auto rounded-2xl border border-[#DFDBD2] bg-white">
            <div className="flex items-center gap-2 border-b border-[#F0EDE6] px-4 py-3">
              <Users className="h-4 w-4 text-[#0E5A68]" />
              <h3 className="text-sm font-bold text-[#112329]">User Governance &amp; Business Role Conversions</h3>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7F5F0] text-[10px] uppercase text-[#4E626A]">
                <tr>
                  <th className="px-3 py-2.5">User</th>
                  <th className="px-3 py-2.5">Role &amp; Status</th>
                  <th className="px-3 py-2.5">Business Req.</th>
                  <th className="px-3 py-2.5">Override Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EDE6]">
                {data.users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-3 py-2.5">
                      <div className="font-bold text-[#112329]">{u.fullName}</div>
                      <div className="font-mono-num text-[10px] text-[#4E626A]">{u.email}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        <StatusBadge status={u.status} />
                        <StatusBadge status="verified" label={u.role.replace(/_/g, " ")} />
                        {u.isProminent && <StatusBadge status="featured" label="Prominent" />}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-[11px]">
                      {u.businessRequestStatus === "pending" ? (
                        <span className="font-semibold text-amber-800">{u.businessRequestNote || "Requested"}</span>
                      ) : (
                        <span className="text-[#4E626A]">{u.businessRequestStatus}</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        {u.status !== "approved" && (
                          <button
                            onClick={() => moderate({ entityType: "user", id: u.id, action: "approve" }, `Approved ${u.fullName}`)}
                            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[10px] font-semibold text-white"
                          >
                            Approve
                          </button>
                        )}
                        {u.status === "pending_review" && (
                          <button
                            onClick={() => moderate({ entityType: "user", id: u.id, action: "reject" }, `Rejected ${u.fullName}`)}
                            className="rounded-lg bg-rose-600 px-2.5 py-1 text-[10px] font-semibold text-white"
                          >
                            Reject
                          </button>
                        )}
                        {u.role !== "SUPER_ADMIN" && (
                          <>
                            <button
                              onClick={() =>
                                moderate(
                                  { entityType: "user", id: u.id, action: "promote_business", role: "MANAGER", tenantId: "auto" },
                                  `Promoted ${u.fullName} to Business Manager`
                                )
                              }
                              className="rounded-lg bg-[#0E5A68] px-2.5 py-1 text-[10px] font-semibold text-white"
                            >
                              Make Business
                            </button>
                            <button
                              onClick={() =>
                                moderate(
                                  { entityType: "user", id: u.id, action: "revert_standard" },
                                  `Reverted ${u.fullName} to Standard User`
                                )
                              }
                              className="rounded-lg bg-[#EAE6DC] px-2.5 py-1 text-[10px] font-semibold text-[#112329]"
                            >
                              Revert
                            </button>
                            <button
                              onClick={() =>
                                moderate(
                                  { entityType: "user", id: u.id, action: "toggle_prominent" },
                                  `Toggled prominent badge for ${u.fullName}`
                                )
                              }
                              className="rounded-lg bg-[#FDF2EC] px-2.5 py-1 text-[10px] font-semibold text-[#C95B2B]"
                            >
                              Prominent
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pending Queues */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {queueEntries.map((q) => (
              <div key={q.key} className="rounded-2xl border border-[#DFDBD2] bg-white p-4">
                <h3 className="text-sm font-bold text-[#112329]">
                  {q.label} <span className="font-mono-num text-xs text-[#C95B2B]">({q.items.length})</span>
                </h3>
                {q.items.length === 0 ? (
                  <p className="mt-2 text-xs text-[#4E626A]">All caught up — zero pending items.</p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {q.items.map((item) => {
                      const id = String(item.id);
                      const label = String(item.name || item.title || item.routeName || id);
                      return (
                        <div key={id} className="flex items-center justify-between gap-2 rounded-xl bg-[#F7F5F0] p-3 text-xs">
                          <div>
                            <div className="font-bold text-[#112329]">{label}</div>
                            <div className="text-[10px] text-[#4E626A]">
                              {String(item.category || item.serviceType || item.workMode || item.spotType || "")}
                            </div>
                          </div>
                          <div className="flex gap-1.5">
                            <button
                              onClick={() => moderate({ entityType: q.key, id, action: "approve" }, `Approved ${label}`)}
                              className="rounded-lg bg-emerald-600 p-1.5 text-white"
                              aria-label="Approve"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => moderate({ entityType: q.key, id, action: "reject" }, `Rejected ${label}`)}
                              className="rounded-lg bg-rose-600 p-1.5 text-white"
                              aria-label="Reject"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Photo Email Fallback Requests */}
          {data.photoRequests.length > 0 && (
            <div className="rounded-2xl border border-[#DFDBD2] bg-white p-4">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#112329]">
                <Mail className="h-4 w-4 text-[#C95B2B]" />
                Manual Photo Fallback Requests (intobusyness@gmail.com)
              </h3>
              <div className="mt-3 space-y-2">
                {data.photoRequests.map((pr) => (
                  <div key={pr.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F7F5F0] p-3 text-xs">
                    <div>
                      <span className="font-bold">{pr.entityName}</span>{" "}
                      <span className="font-mono-num text-[10px] text-[#0E5A68]">{pr.subjectLine}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={pr.status === "attached" ? "approved" : "pending"} label={pr.status} />
                      {pr.status !== "attached" && (
                        <>
                          <button
                            onClick={() => setTab("media")}
                            className="rounded-lg bg-[#FDF2EC] px-2.5 py-1 text-[10px] font-semibold text-[#C95B2B]"
                          >
                            Attach in Media Studio
                          </button>
                          <button
                            onClick={() => moderate({ entityType: "photo_request", id: pr.id, action: "mark_attached" }, "Marked photo attached!")}
                            className="rounded-lg bg-[#0E5A68] px-2.5 py-1 text-[10px] font-semibold text-white"
                          >
                            Mark Attached
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: IMAGES, MEDIA & CATEGORY ICONS */}
      {tab === "media" && <AdminMediaManager onNotify={notify} />}

      {/* TAB 4: SHOP ADS & REVENUE */}
      {tab === "ads" && <AdminAdsManager onNotify={notify} />}

      {/* TAB 3: SUBSCRIPTIONS */}
      {tab === "plans" && (
        <div className="mt-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-[#0E5A68]/25 bg-[#EBF2F3] p-5">
            <div>
              <h2 className="text-base font-bold text-[#112329]">One-Click Make Entire Platform 100% Free</h2>
              <p className="text-xs text-[#4E626A]">
                Instantly overrides pricing across the homepage, registration, and POS onboarding to ₹0 without deleting your saved plans.
              </p>
            </div>
            <button onClick={toggleFreePlatform} className="inline-flex items-center gap-2 text-sm font-bold text-[#0E5A68]">
              {data.settings.freePlatformOverride ? (
                <ToggleRight className="h-9 w-9 text-emerald-600" />
              ) : (
                <ToggleLeft className="h-9 w-9 text-slate-400" />
              )}
              {data.settings.freePlatformOverride ? "FREE ON" : "STANDARD"}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {data.plans.map((p) => (
              <div key={p.id} className="flex flex-col justify-between rounded-2xl border border-[#DFDBD2] bg-white p-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#112329]">{p.name}</h3>
                    <StatusBadge status={p.isActive ? "approved" : "suspended"} label={p.isActive ? "ON" : "OFF"} />
                  </div>
                  <p className="mt-1 font-mono-num text-2xl font-bold text-[#0E5A68]">
                    {data.settings.freePlatformOverride ? "₹0" : formatInr(p.priceInr)}
                  </p>
                  <p className="text-[11px] text-[#4E626A]">{p.billingCycle} • {p.trialDays}d trial</p>
                  <p className="mt-2 text-xs text-[#4E626A]">{p.description}</p>
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#F0EDE6] pt-3">
                  <button
                    onClick={() => patchPlan({ id: p.id, isActive: !p.isActive })}
                    className="rounded-lg bg-[#EBF2F3] px-2.5 py-1 text-[10px] font-semibold text-[#0E5A68]"
                  >
                    Toggle {p.isActive ? "OFF" : "ON"}
                  </button>
                  <button
                    onClick={() => patchPlan({ id: p.id, isDefaultTrial: true })}
                    className="rounded-lg bg-[#FDF2EC] px-2.5 py-1 text-[10px] font-semibold text-[#C95B2B]"
                  >
                    Set Default Trial
                  </button>
                  <button
                    onClick={() => deletePlan(p.id)}
                    className="rounded-lg bg-rose-50 px-2.5 py-1 text-[10px] font-semibold text-rose-700"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={createPlan} className="grid grid-cols-1 gap-3 rounded-2xl border border-[#DFDBD2] bg-white p-5 sm:grid-cols-3">
            <h3 className="flex items-center gap-2 text-sm font-bold sm:col-span-3">
              <Plus className="h-4 w-4 text-[#0E5A68]" />
              Create New Subscription Plan
            </h3>
            <input required placeholder="Plan Name *" value={newPlan.name} onChange={(e) => setNewPlan({ ...newPlan, name: e.target.value })} className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-xs" />
            <input required type="number" min={0} placeholder="Price (INR)" value={newPlan.priceInr} onChange={(e) => setNewPlan({ ...newPlan, priceInr: Number(e.target.value) })} className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-xs" />
            <select value={newPlan.billingCycle} onChange={(e) => setNewPlan({ ...newPlan, billingCycle: e.target.value as typeof newPlan.billingCycle })} className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-xs">
              <option value="monthly">monthly</option><option value="yearly">yearly</option><option value="free">free</option><option value="one_time">one_time</option>
            </select>
            <input required placeholder="Description *" value={newPlan.description} onChange={(e) => setNewPlan({ ...newPlan, description: e.target.value })} className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-xs sm:col-span-2" />
            <input type="number" min={0} placeholder="Trial Days" value={newPlan.trialDays} onChange={(e) => setNewPlan({ ...newPlan, trialDays: Number(e.target.value) })} className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-xs" />
            <input placeholder="Features (comma-separated)" value={newPlan.featuresText} onChange={(e) => setNewPlan({ ...newPlan, featuresText: e.target.value })} className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-xs sm:col-span-2" />
            <button type="submit" className="rounded-xl bg-[#0E5A68] py-2 text-xs font-semibold text-white">Create Plan</button>
          </form>
        </div>
      )}

      {/* TAB 4: GLOBAL SETTINGS & SEO */}
      {tab === "settings" && settingsDraft && (
        <form onSubmit={saveSettings} className="mt-6 grid grid-cols-1 gap-4 rounded-2xl border border-[#DFDBD2] bg-white p-6 md:grid-cols-2">
          <label className="flex items-center gap-2 text-xs font-semibold md:col-span-2">
            <input
              type="checkbox"
              checked={settingsDraft.announcementEnabled}
              onChange={(e) => setSettingsDraft({ ...settingsDraft, announcementEnabled: e.target.checked })}
            />
            Show System-Wide Announcement Banner
          </label>
          <label className="text-xs font-semibold md:col-span-2">
            Announcement Text
            <input
              value={settingsDraft.announcementText}
              onChange={(e) => setSettingsDraft({ ...settingsDraft, announcementText: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
            />
          </label>
          <label className="text-xs font-semibold">
            Photo Fallback Email
            <input
              type="email"
              value={settingsDraft.photoFallbackEmail}
              onChange={(e) => setSettingsDraft({ ...settingsDraft, photoFallbackEmail: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
            />
          </label>
          <label className="text-xs font-semibold">
            Auto-Delete Unapproved Timeout (Days)
            <input
              type="number"
              min={1}
              value={settingsDraft.autoDeleteUnapprovedDays}
              onChange={(e) => setSettingsDraft({ ...settingsDraft, autoDeleteUnapprovedDays: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
            />
          </label>
          <label className="text-xs font-semibold">
            Default Trial Days
            <input
              type="number"
              min={1}
              value={settingsDraft.defaultTrialDays}
              onChange={(e) => setSettingsDraft({ ...settingsDraft, defaultTrialDays: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
            />
          </label>
          <label className="text-xs font-semibold">
            Platform Fee (%)
            <input
              type="number"
              step="0.1"
              min={0}
              value={settingsDraft.platformFeePercent}
              onChange={(e) => setSettingsDraft({ ...settingsDraft, platformFeePercent: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
            />
          </label>
          <label className="text-xs font-semibold">
            Ad Inquiry Email
            <input
              type="email"
              value={settingsDraft.adInquiryEmail}
              onChange={(e) => setSettingsDraft({ ...settingsDraft, adInquiryEmail: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
            />
          </label>
          <label className="text-xs font-semibold">
            Ad Rate Card / Placement Note
            <input
              value={settingsDraft.adRateCardText}
              onChange={(e) => setSettingsDraft({ ...settingsDraft, adRateCardText: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
            />
          </label>
          <label className="flex items-center gap-2 text-xs font-semibold md:col-span-2">
            <input
              type="checkbox"
              checked={settingsDraft.showEmptyAdSlots}
              onChange={(e) => setSettingsDraft({ ...settingsDraft, showEmptyAdSlots: e.target.checked })}
            />
            Show &ldquo;Designated Shop Ad Space Available — Email Admin to Inquire&rdquo; on Shop Pages
          </label>
          <label className="text-xs font-semibold md:col-span-2">
            Global SEO Title
            <input
              value={settingsDraft.seoTitle}
              onChange={(e) => setSettingsDraft({ ...settingsDraft, seoTitle: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
            />
          </label>
          <label className="text-xs font-semibold md:col-span-2">
            Global SEO Description
            <textarea
              rows={2}
              value={settingsDraft.seoDescription}
              onChange={(e) => setSettingsDraft({ ...settingsDraft, seoDescription: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
            />
          </label>
          <div className="md:col-span-2">
            <button type="submit" className="rounded-xl bg-[#0E5A68] px-6 py-2.5 text-sm font-semibold text-white">
              Save Global Settings
            </button>
          </div>
        </form>
      )}

      {/* TAB 5: BACKUPS & AUDIT LOGS */}
      {tab === "backup" && (
        <div className="mt-6 space-y-6">
          <div className="rounded-2xl border border-[#DFDBD2] bg-white p-6">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#112329]">
              <Database className="h-5 w-5 text-[#0E5A68]" />
              One-Click Full Database Export / Backup
            </h2>
            <p className="mt-1 text-xs text-[#4E626A]">
              Downloads all 22 tables (password hashes automatically redacted for export hygiene).
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              {(["json", "csv", "sql"] as const).map((fmt) => (
                <a
                  key={fmt}
                  href={`/api/admin/backup?format=${fmt}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0E5A68] px-4 py-2.5 text-xs font-bold uppercase text-white hover:bg-[#083A44]"
                >
                  <Download className="h-4 w-4" />
                  Export {fmt.toUpperCase()}
                </a>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#DFDBD2] bg-white">
            <div className="border-b border-[#F0EDE6] px-4 py-3 text-sm font-bold text-[#112329]">
              Recent Security &amp; Governance Audit Logs
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7F5F0] text-[10px] uppercase text-[#4E626A]">
                <tr><th className="px-3 py-2">Date</th><th className="px-3 py-2">Actor</th><th className="px-3 py-2">Action</th><th className="px-3 py-2">Target</th></tr>
              </thead>
              <tbody className="divide-y divide-[#F0EDE6]">
                {data.auditLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="px-3 py-2 font-mono-num text-[11px]">{formatShortDate(l.createdAt)}</td>
                    <td className="px-3 py-2">{l.actorEmail}</td>
                    <td className="px-3 py-2 font-mono-num font-semibold text-[#0E5A68]">{l.action}</td>
                    <td className="px-3 py-2">{l.targetType} {l.targetId ? `(${l.targetId})` : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
