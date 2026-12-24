"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  ExternalLink,
  Image as ImageIcon,
  Mail,
  Megaphone,
  Pause,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { AdInquiryDTO, ShopAdDTO } from "@/lib/db/ads-helpers";
import type { MediaAssetDTO } from "@/lib/db/media-helpers";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { MediaPickerModal } from "./MediaPickerModal";
import { formatInr, formatShortDate } from "@/lib/utils";

interface ListingOpt {
  id: string;
  slug: string;
  name: string;
  category: string;
  status: string;
  mainImage: string | null;
}

interface AdsPayload {
  shopAds: ShopAdDTO[];
  adInquiries: AdInquiryDTO[];
  listings: ListingOpt[];
  totalAdRevenueInr: number;
  adSettings: {
    adInquiryEmail: string;
    adRateCardText: string;
    showEmptyAdSlots: boolean;
  };
}

export function AdminAdsManager({
  onNotify,
}: {
  onNotify: (msg: string) => void;
}) {
  const [data, setData] = useState<AdsPayload | null>(null);
  const [mediaLibrary, setMediaLibrary] = useState<MediaAssetDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);

  const [editingAdId, setEditingAdId] = useState<string | null>(null);
  const [form, setForm] = useState({
    listingId: "",
    headline: "",
    description: "",
    imageUrl: "",
    ctaLabel: "View Offer",
    ctaUrl: "",
    placement: "shop_and_directory" as "shop_page" | "shop_and_directory" | "homepage_featured",
    amountInr: 499,
    startsAt: "",
    endsAt: "",
    isActive: true,
    inquiryId: "",
  });

  const [settingsDraft, setSettingsDraft] = useState({
    adInquiryEmail: "",
    adRateCardText: "",
    showEmptyAdSlots: true,
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [adsRes, medRes] = await Promise.all([
        fetch("/api/admin/ads", { cache: "no-store" }),
        fetch("/api/admin/upload", { cache: "no-store" }),
      ]);
      if (adsRes.ok) {
        const j = (await adsRes.json()) as AdsPayload;
        setData(j);
        setSettingsDraft(j.adSettings);
        setForm((prev) => ({
          ...prev,
          listingId: prev.listingId || j.listings[0]?.id || "",
        }));
      }
      if (medRes.ok) {
        const m = await medRes.json();
        setMediaLibrary(m.assets || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const resetForm = () => {
    setEditingAdId(null);
    setForm({
      listingId: data?.listings[0]?.id || "",
      headline: "",
      description: "",
      imageUrl: "",
      ctaLabel: "View Offer",
      ctaUrl: "",
      placement: "shop_and_directory",
      amountInr: 499,
      startsAt: "",
      endsAt: "",
      isActive: true,
      inquiryId: "",
    });
  };

  const handleSaveAd = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = editingAdId
      ? {
          action: "update_ad",
          id: editingAdId,
          headline: form.headline,
          description: form.description,
          imageUrl: form.imageUrl || null,
          ctaLabel: form.ctaLabel,
          ctaUrl: form.ctaUrl || null,
          placement: form.placement,
          amountInr: Number(form.amountInr),
          startsAt: form.startsAt || null,
          endsAt: form.endsAt || null,
          isActive: form.isActive,
        }
      : {
          ...form,
          imageUrl: form.imageUrl || null,
          ctaUrl: form.ctaUrl || null,
          amountInr: Number(form.amountInr),
          startsAt: form.startsAt || null,
          endsAt: form.endsAt || null,
          inquiryId: form.inquiryId || undefined,
        };

    const res = await fetch("/api/admin/ads", {
      method: editingAdId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const j = await res.json();
    if (!res.ok) {
      onNotify(j.error || "Could not save shop advertisement.");
      return;
    }
    onNotify(editingAdId ? "Shop advertisement updated!" : "Shop advertisement published!");
    resetForm();
    loadAll();
  };

  const toggleAdActive = async (ad: ShopAdDTO) => {
    const res = await fetch("/api/admin/ads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_ad", id: ad.id, isActive: !ad.isActive }),
    });
    if (res.ok) {
      onNotify(ad.isActive ? `Paused ad for ${ad.listingName}` : `Activated ad for ${ad.listingName}`);
      loadAll();
    }
  };

  const deleteAd = async (ad: ShopAdDTO) => {
    const res = await fetch(`/api/admin/ads?id=${encodeURIComponent(ad.id)}`, { method: "DELETE" });
    if (res.ok) {
      onNotify(`Deleted ad for ${ad.listingName}`);
      if (editingAdId === ad.id) resetForm();
      loadAll();
    }
  };

  const updateInquiryStatus = async (id: string, status: string) => {
    const res = await fetch("/api/admin/ads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_inquiry_status", id, status }),
    });
    if (res.ok) {
      onNotify(`Updated inquiry status to ${status.replace(/_/g, " ")}`);
      loadAll();
    }
  };

  const saveAdSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settingsDraft),
    });
    if (res.ok) {
      onNotify("Ad inquiry settings updated!");
      loadAll();
    }
  };

  if (loading || !data) {
    return (
      <div className="mt-6 rounded-2xl border border-[#DFDBD2] bg-white p-10 text-center text-sm text-[#4E626A]">
        Loading Shop Advertisements &amp; Revenue Center...
      </div>
    );
  }

  const activeCount = data.shopAds.filter((a) => a.isActive).length;
  const pendingInq = data.adInquiries.filter((i) => i.status === "awaiting_email").length;

  return (
    <div className="mt-6 space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#DFDBD2] bg-white p-4">
          <p className="text-[11px] font-medium text-[#4E626A]">Total Ad Revenue</p>
          <p className="mt-1 font-mono-num text-2xl font-bold text-emerald-700">
            {formatInr(data.totalAdRevenueInr)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#DFDBD2] bg-white p-4">
          <p className="text-[11px] font-medium text-[#4E626A]">Active Shop Ads</p>
          <p className="mt-1 font-mono-num text-2xl font-bold text-[#0E5A68]">{activeCount}</p>
        </div>
        <div className="rounded-2xl border border-[#DFDBD2] bg-white p-4">
          <p className="text-[11px] font-medium text-[#4E626A]">Email Ad Inquiries</p>
          <p className="mt-1 font-mono-num text-2xl font-bold text-[#C95B2B]">
            {data.adInquiries.length} ({pendingInq} new)
          </p>
        </div>
        <div className="rounded-2xl border border-[#DFDBD2] bg-white p-4">
          <p className="text-[11px] font-medium text-[#4E626A]">Inquiry Email</p>
          <p className="mt-1 truncate font-mono-num text-xs font-bold text-[#112329]">
            {data.adSettings.adInquiryEmail}
          </p>
        </div>
      </div>

      {/* Ad Settings */}
      <form
        onSubmit={saveAdSettings}
        className="grid grid-cols-1 gap-3 rounded-2xl border border-[#DFDBD2] bg-white p-5 md:grid-cols-3"
      >
        <div className="md:col-span-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#112329]">
            <Megaphone className="h-4 w-4 text-[#C95B2B]" />
            Designated Ad Space &amp; Email Inquiry Configuration
          </h2>
          <label className="flex items-center gap-2 text-xs font-semibold text-[#112329]">
            <input
              type="checkbox"
              checked={settingsDraft.showEmptyAdSlots}
              onChange={(e) =>
                setSettingsDraft({ ...settingsDraft, showEmptyAdSlots: e.target.checked })
              }
            />
            Show &ldquo;Ad Space Available — Email to Inquire&rdquo; on Shop Pages
          </label>
        </div>
        <label className="text-xs font-semibold text-[#112329]">
          Your Ad Inquiry Email *
          <input
            required
            type="email"
            value={settingsDraft.adInquiryEmail}
            onChange={(e) => setSettingsDraft({ ...settingsDraft, adInquiryEmail: e.target.value })}
            className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-xs"
          />
        </label>
        <label className="text-xs font-semibold text-[#112329] md:col-span-2">
          Rate Card / Promotion Note (shown on empty ad spots)
          <div className="mt-1 flex gap-2">
            <input
              value={settingsDraft.adRateCardText}
              onChange={(e) => setSettingsDraft({ ...settingsDraft, adRateCardText: e.target.value })}
              className="flex-1 rounded-xl border border-[#DFDBD2] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#0E5A68] px-4 py-2 text-xs font-semibold text-white hover:bg-[#083A44]"
            >
              Save
            </button>
          </div>
        </label>
      </form>

      {/* Create / Edit Ad Form */}
      <form
        onSubmit={handleSaveAd}
        className="grid grid-cols-1 gap-3 rounded-2xl border border-[#DFDBD2] bg-white p-5 sm:grid-cols-2 lg:grid-cols-3"
      >
        <div className="flex items-center justify-between sm:col-span-2 lg:col-span-3">
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#112329]">
            <Plus className="h-4 w-4 text-[#0E5A68]" />
            {editingAdId ? "Edit Shop Advertisement" : "Place New Shop Owner Advertisement"}
          </h3>
          {editingAdId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-[#C95B2B] hover:underline"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <label className="text-xs font-semibold text-[#112329]">
          Shop / Directory Page *
          <select
            required
            disabled={Boolean(editingAdId)}
            value={form.listingId}
            onChange={(e) => setForm({ ...form, listingId: e.target.value })}
            className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-xs"
          >
            {data.listings.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.category})
              </option>
            ))}
          </select>
        </label>

        <label className="text-xs font-semibold text-[#112329]">
          Ad Headline *
          <input
            required
            placeholder="e.g. Weekend Mega Spice Sale — 20% Off!"
            value={form.headline}
            onChange={(e) => setForm({ ...form, headline: e.target.value })}
            className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-xs"
          />
        </label>

        <label className="text-xs font-semibold text-[#112329]">
          Ad Fee / Revenue (₹)
          <input
            type="number"
            min={0}
            value={form.amountInr}
            onChange={(e) => setForm({ ...form, amountInr: Number(e.target.value) })}
            className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-xs"
          />
        </label>

        <label className="text-xs font-semibold text-[#112329] sm:col-span-2 lg:col-span-3">
          Ad Offer Copy *
          <textarea
            required
            rows={2}
            placeholder="Describe the shop's advertisement offer, timings, or promo details..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-xs"
          />
        </label>

        <label className="text-xs font-semibold text-[#112329]">
          Placement
          <select
            value={form.placement}
            onChange={(e) => setForm({ ...form, placement: e.target.value as typeof form.placement })}
            className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-xs"
          >
            <option value="shop_page">Shop Page Spot Only</option>
            <option value="shop_and_directory">Shop Page + Directory Strip</option>
            <option value="homepage_featured">Shop + Directory + Homepage</option>
          </select>
        </label>

        <label className="text-xs font-semibold text-[#112329]">
          CTA Button Label
          <input
            value={form.ctaLabel}
            onChange={(e) => setForm({ ...form, ctaLabel: e.target.value })}
            className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-xs"
          />
        </label>

        <label className="text-xs font-semibold text-[#112329]">
          CTA Link (optional — WhatsApp, tel:, URL)
          <input
            placeholder="https://wa.me/... or tel:+91..."
            value={form.ctaUrl}
            onChange={(e) => setForm({ ...form, ctaUrl: e.target.value })}
            className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-xs"
          />
        </label>

        <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-3">
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFDBD2] bg-[#F7F5F0] px-3 py-2 text-xs font-semibold text-[#112329]"
          >
            <ImageIcon className="h-3.5 w-3.5 text-[#0E5A68]" />
            {form.imageUrl ? "Change Ad Banner Image" : "Pick / Upload Ad Image"}
          </button>
          {form.imageUrl && (
            <>
              <span className="truncate font-mono-num text-[11px] text-[#0E5A68]">
                {form.imageUrl}
              </span>
              <button
                type="button"
                onClick={() => setForm({ ...form, imageUrl: "" })}
                className="text-xs font-semibold text-rose-700"
              >
                Remove Image
              </button>
            </>
          )}
          <label className="ml-auto flex items-center gap-1.5 text-xs font-semibold">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
            Publish Active Immediately
          </label>
          <button
            type="submit"
            className="rounded-xl bg-[#C95B2B] px-5 py-2 text-xs font-bold text-white hover:bg-[#A9491F]"
          >
            {editingAdId ? "Save Ad Updates" : "Publish Shop Ad"}
          </button>
        </div>
      </form>

      {/* Active & Saved Shop Ads */}
      <div className="rounded-2xl border border-[#DFDBD2] bg-white p-5">
        <h3 className="text-sm font-bold text-[#112329]">
          Published &amp; Paused Shop Advertisements ({data.shopAds.length})
        </h3>
        {data.shopAds.length === 0 ? (
          <p className="mt-2 text-xs text-[#4E626A]">
            No shop advertisements placed yet. Empty designated spots on shop pages prompt owners to email you at {data.adSettings.adInquiryEmail}.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {data.shopAds.map((ad) => (
              <div key={ad.id} className="overflow-hidden rounded-2xl border border-[#DFDBD2] bg-[#FAF9F6] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge
                        status={ad.isActive ? "approved" : "suspended"}
                        label={ad.isActive ? "ACTIVE AD" : "PAUSED"}
                      />
                      <span className="rounded-full bg-[#EBF2F3] px-2 py-0.5 font-mono-num text-[10px] font-bold text-[#0E5A68]">
                        {formatInr(ad.amountInr)}
                      </span>
                      <span className="text-[10px] font-semibold text-[#4E626A]">
                        {ad.placement.replace(/_/g, " ")}
                      </span>
                    </div>
                    <h4 className="mt-1.5 text-sm font-bold text-[#112329]">{ad.headline}</h4>
                    <Link
                      href={`/directory/${ad.listingSlug}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0E5A68] hover:underline"
                    >
                      {ad.listingName}
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>
                  {ad.imageUrl && (
                    <img
                      src={ad.imageUrl}
                      alt={ad.headline}
                      className="h-14 w-20 shrink-0 rounded-xl object-cover ring-1 ring-[#DFDBD2]"
                    />
                  )}
                </div>
                <p className="mt-2 text-xs text-[#4E626A]">{ad.description}</p>
                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#EAE6DC] pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAdId(ad.id);
                      setForm({
                        listingId: ad.listingId,
                        headline: ad.headline,
                        description: ad.description,
                        imageUrl: ad.imageUrl || "",
                        ctaLabel: ad.ctaLabel,
                        ctaUrl: ad.ctaUrl || "",
                        placement: ad.placement as typeof form.placement,
                        amountInr: ad.amountInr,
                        startsAt: ad.startsAt || "",
                        endsAt: ad.endsAt || "",
                        isActive: ad.isActive,
                        inquiryId: "",
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0E5A68] px-2.5 py-1 text-[11px] font-semibold text-white"
                  >
                    <Pencil className="h-3 w-3" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleAdActive(ad)}
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#112329] ring-1 ring-[#DFDBD2]"
                  >
                    {ad.isActive ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                    {ad.isActive ? "Pause" : "Activate"}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteAd(ad)}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700"
                  >
                    <Trash2 className="h-3 w-3" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Email Ad Inquiries Log */}
      <div className="rounded-2xl border border-[#DFDBD2] bg-white p-5">
        <h3 className="flex items-center gap-2 text-sm font-bold text-[#112329]">
          <Mail className="h-4 w-4 text-[#C95B2B]" />
          Shop Owner Advertisement Email Inquiries ({data.adInquiries.length})
        </h3>
        {data.adInquiries.length === 0 ? (
          <p className="mt-2 text-xs text-[#4E626A]">No ad inquiries recorded yet.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {data.adInquiries.map((inq) => (
              <div
                key={inq.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F7F5F0] p-3 text-xs"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[#112329]">{inq.listingName}</span>
                    <StatusBadge
                      status={inq.status === "approved_live" ? "approved" : "pending"}
                      label={inq.status.replace(/_/g, " ")}
                    />
                    <span className="font-mono-num text-[10px] text-[#4E626A]">
                      {formatShortDate(inq.createdAt)}
                    </span>
                  </div>
                  <p className="font-mono-num text-[11px] text-[#0E5A68]">{inq.subjectLine}</p>
                  {inq.contactEmail && (
                    <p className="text-[11px] text-[#4E626A]">
                      From: {inq.contactName || "Shop Owner"} ({inq.contactEmail})
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {inq.listingId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAdId(null);
                        setForm((prev) => ({
                          ...prev,
                          listingId: inq.listingId || prev.listingId,
                          inquiryId: inq.id,
                          headline: `${inq.listingName} — Special Offer`,
                        }));
                        onNotify(`Pre-filled ad form for ${inq.listingName}`);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#C95B2B] px-2.5 py-1 text-[11px] font-semibold text-white"
                    >
                      <Sparkles className="h-3 w-3" />
                      Create Ad
                    </button>
                  )}
                  {inq.status !== "approved_live" && (
                    <button
                      type="button"
                      onClick={() => updateInquiryStatus(inq.id, "approved_live")}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0E5A68] px-2.5 py-1 text-[11px] font-semibold text-white"
                    >
                      <Check className="h-3 w-3" />
                      Mark Live
                    </button>
                  )}
                  {inq.status === "awaiting_email" && (
                    <button
                      type="button"
                      onClick={() => updateInquiryStatus(inq.id, "replied")}
                      className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#112329] ring-1 ring-[#DFDBD2]"
                    >
                      Mark Replied
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <MediaPickerModal
        open={pickerOpen}
        title="Choose Shop Ad Banner Image"
        mode="image"
        mediaLibrary={mediaLibrary}
        currentUrl={form.imageUrl}
        onClose={() => setPickerOpen(false)}
        onSelectImage={(url) => setForm((prev) => ({ ...prev, imageUrl: url }))}
        onUploadedAsset={(asset) => setMediaLibrary((prev) => [asset, ...prev])}
      />
    </div>
  );
}
